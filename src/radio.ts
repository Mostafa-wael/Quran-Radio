import * as vscode from "vscode";
import { get as fetch } from "https";
import { stations, surahs, surahNumber } from "./catalog";
import { getVlcPath } from "./config";
import { play, stop } from "./player";
import { firstPlayable } from "./probe";

let log: (msg: string) => void = () => undefined;
export function setLog(fn: (msg: string) => void) {
  log = fn;
}

// What play() plays. Live radios stream without a check; recorded surahs are checked first.
let source = { name: "Amazing short Recitations", live: true, urls: ["https://qurango.net/radio/tarateel"] };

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
  const url = source.live ? source.urls[0] : await firstPlayable(source.urls);
  log(url ? `source: ${url}` : `no playable source for "${source.name}"`);
  if (!url) {
    vscode.window.showErrorMessage(`Quran Radio: "${source.name}" isn't available right now. Pick another surah or reciter.`);
    return;
  }
  log(`play ${url} with VLC at "${vlcPath}"`);
  play(vlcPath, url, {
    log,
    onError: (err) => {
      vscode.window.showErrorMessage(
        `Quran Radio: could not start VLC at "${vlcPath}" (${err.message}). Install VLC or set "quranradio.vlc_path" in your user settings.`
      );
    },
  });
}

/** Command: quranradio.stop. Only stops the VLC this extension started. */
export async function stopStream() {
  log("stop");
  stop();
}

/** Command: quranradio.changeRadio. Cancelling either picker changes nothing. */
export async function changeRadio() {
  const name = await vscode.window.showQuickPick(stations.map((s) => s.name), { placeHolder: "Select a radio" });
  const station = stations.find((s) => s.name === name);
  if (!station) {
    return;
  }
  if (station.kind === "live") {
    source = { name: station.name, live: true, urls: [station.url] };
  } else {
    const picked = await vscode.window.showQuickPick(surahs, { placeHolder: "Select a surah" });
    const n = picked && surahNumber(picked);
    if (!n) {
      return;
    }
    source = {
      name: `${station.name} (surah ${n})`,
      live: false,
      urls: station.fallbackUrl ? [station.url(n), station.fallbackUrl(n)] : [station.url(n)],
    };
  }
  vscode.window.showInformationMessage("Current radio is: " + station.name);
  await stopStream();
  await playStream();
}
