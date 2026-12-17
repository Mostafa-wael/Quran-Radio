import * as vscode from "vscode";
import { get as fetch } from "https";
import { stations, surahs, surahNumber } from "./catalog";
import { getVlcPath } from "./config";
import { play, stop } from "./player";
import { firstPlayable } from "./probe";
import { showPlaying, showStopped } from "./statusBar";

let streamUrls = ["https://qurango.net/radio/tarateel"]; // "Amazing short Recitations"; reciters add an mp3quran.net fallback

/** Resolves false on any error or after 5s, never rejects. */
function hasConnection(): Promise<boolean> {
  return new Promise((resolve) => {
    const req = fetch("https://detectportal.firefox.com/success.txt", (res) => {
      res.resume(); // drain so the socket is released
      resolve(res.statusCode === 200);
    });
    req.setTimeout(5000, () => {
      req.destroy();
      resolve(false);
    });
    req.on("error", () => resolve(false));
  });
}

/** Command: quranradio.play */
export async function playStream() {
  if (!(await hasConnection())) {
    vscode.window.showInformationMessage("Can't play, no internet connection.");
    return;
  }
  const vlcPath = getVlcPath();
  const url = await firstPlayable(streamUrls);
  showPlaying();
  play(vlcPath, url, {
    onError: (err) => {
      showStopped();
      vscode.window.showErrorMessage(
        `Quran Radio: could not start VLC at "${vlcPath}" (${err.message}). Install VLC or set "quranradio.vlc_path" in your user settings.`
      );
    },
    onExit: showStopped, // e.g. a surah finished playing
  });
}

/** Command: quranradio.stop. Only stops the VLC this extension started. */
export async function stopStream() {
  showStopped();
  stop();
}

/** Command: quranradio.changeRadio. Cancelling either picker changes nothing. */
export async function changeRadio() {
  const name = await vscode.window.showQuickPick(stations.map((s) => s.name), { placeHolder: "Select a radio" });
  const station = stations.find((s) => s.name === name);
  if (!station) {
    return;
  }
  let surah = 0;
  if (!station.live) {
    const picked = await vscode.window.showQuickPick(surahs, { placeHolder: "Select a surah" });
    const n = picked && surahNumber(picked);
    if (!n) {
      return;
    }
    surah = n;
  }
  streamUrls = station.fallbackUrl ? [station.url(surah), station.fallbackUrl(surah)] : [station.url(surah)];
  vscode.window.showInformationMessage("Current radio is: " + station.name);
  await stopStream();
  await playStream();
}
