// imports
import * as vscode from "vscode";
import { get as fetch } from "https";
import { updateSidebar } from "./UI";
import { play, stop } from "./player";
import { getMediaPlayer } from "./utilities";

// variables
let streamUrl = "https://qurango.net/radio/tarateel";

// functions
/**
 * Sets the URL played by the next playStream().
 */
export function setStreamUrl(url: string) {
  streamUrl = url;
}

/**
 * Check the status of the internet connection.
 * @returns The internet connection status
 */
async function hasConnection() {
  const portal = "https://detectportal.firefox.com/success.txt";
  return new Promise<boolean>((resolve) => {
    const req = fetch(portal, (res) => {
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

/**
 * Runs the radio.
 */
export async function playStream() {
  if (!(await hasConnection())) {
    vscode.window.showInformationMessage("Can't play, no internet connection.");
    return;
  }
  const vlcPath = getMediaPlayer();
  updateSidebar("◼ Quran Radio", "◼ Stop playing", "quranradio.stop");
  play(vlcPath, streamUrl, {
    onError: (err) => {
      updateSidebar("▶ Quran Radio", "▶ Start playing", "quranradio.play");
      vscode.window.showErrorMessage(
        `Quran Radio: could not start VLC at "${vlcPath}" (${err.message}). Install VLC or set "quranradio.vlc_path" in your user settings.`
      );
    },
    // e.g. a surah finished playing
    onExit: () => updateSidebar("▶ Quran Radio", "▶ Start playing", "quranradio.play"),
  });
}

/**
 * Stops the radio.
 */
export async function stopStream() {
  updateSidebar("▶ Quran Radio", "▶ Start playing", "quranradio.play");
  stop();
}
