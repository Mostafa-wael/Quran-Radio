import * as vscode from "vscode";
import { get as fetch } from "https";
import { RecitedStation, categories, liveStations, reciters, stations, surahs, surahNumber } from "./catalog";
import { getPlayer } from "./config";
import { isPlaying, isSuspended, play, resume, stop, suspend } from "./player";
import { firstPlayable } from "./probe";

let log: (msg: string) => void = () => undefined;
export function setLog(fn: (msg: string) => void) {
  log = fn;
}

// What play() plays. Live radios stream without a check; recorded surahs are checked first.
const sourceChanged = new vscode.EventEmitter<void>();
/** Fires when the user picks another radio or reciter. */
export const onSourceChange = sourceChanged.event;
/** Name of the station or recitation Play will start. */
export function currentSourceName(): string {
  return source.name;
}

let source = { name: "Amazing short Recitations", live: true, urls: ["https://qurango.net/radio/tarateel"] };

const surahSource = (station: RecitedStation, n: number) => ({
  name: `${station.name} (surah ${n})`,
  live: false,
  urls: station.fallbackUrl ? [station.url(n), station.fallbackUrl(n)] : [station.url(n)],
});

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
  await start(false);
}

/** Plays `source`. With `overlay`, what is playing is paused and resumes when this ends. `onEnd` runs when it ends, however it ends. */
async function start(overlay: boolean, onEnd?: () => void) {
  if (!(await hasConnection())) {
    vscode.window.showInformationMessage("Can't play, no internet connection.");
    return;
  }
  const resolved = getPlayer();
  if (!resolved) {
    vscode.window.showErrorMessage(
      'Quran Radio: no supported media player found. Install VLC, mpv, ffplay or mpg123, or set "quranradio.player" and "quranradio.playerPath".'
    );
    return;
  }
  const { player, command } = resolved;
  const url = source.live ? source.urls[0] : await firstPlayable(source.urls);
  log(url ? `source: ${url}` : `no playable source for "${source.name}"`);
  if (!url) {
    vscode.window.showErrorMessage(`Quran Radio: "${source.name}" isn't available right now. Pick another surah or reciter.`);
    return;
  }
  log(`play ${url} with ${player.name} at "${command}"`);
  play(command, player.args(url), {
    log,
    onEnd,
    onError: (err) => {
      vscode.window.showErrorMessage(
        `Quran Radio: could not start ${player.name} at "${command}" (${err.message}). Install ${player.name} or set "quranradio.playerPath" in your user settings.`
      );
    },
  }, overlay);
}

/** Command: quranradio.stop. Only stops the player this extension started. */
export async function stopStream() {
  log("stop");
  stop();
}

/** Command: quranradio.changeRadio. Cancelling either picker changes nothing. */
export async function changeRadio() {
  const category = await vscode.window.showQuickPick([categories.live, categories.recited], { placeHolder: "What do you want to listen to?" });
  if (!category) {
    return;
  }
  const live = category === categories.live;
  const name = await vscode.window.showQuickPick((live ? liveStations() : reciters()).map((s) => s.name), {
    placeHolder: live ? "Choose a live radio" : "Choose a reciter"
  });
  const station = stations.find((s) => s.name === name);
  if (!station) {
    return;
  }
  if (station.kind === "live") {
    source = { name: station.name, live: true, urls: [station.url] };
  } else {
    const picked = await vscode.window.showQuickPick(surahs, { placeHolder: "Choose a surah" });
    const n = picked && surahNumber(picked);
    if (!n) {
      return;
    }
    source = surahSource(station, n);
  }
  sourceChanged.fire();
  vscode.window.showInformationMessage("Current radio is: " + station.name);
  await stopStream();
  await playStream();
}

const defaultReciter = "Mashary Rashid Alafasy";

/**
 * Plays one ayah (1-6236, its number in the whole Quran) with the default reciter, for the verse notification.
 * What was playing is paused and resumes afterwards, where it was. If it cannot be paused (Windows, a confined snap VLC),
 * asks first, because it would be stopped for good.
 */
export async function playAyah(n: number) {
  const station = stations.find((s) => s.name === defaultReciter);
  if (!station || station.kind !== "recited" || !station.ayahUrl) {
    return;
  }
  if (isPlaying()) {
    if (suspend()) {
      vscode.window.showInformationMessage("Quran Radio is paused while this verse plays. It resumes right after.");
    } else {
      const choice = await vscode.window.showWarningMessage(
        "Quran Radio is already playing and cannot be paused here. Listening to this verse will stop it, and it will not resume.",
        "Stop and listen",
        "Keep playing"
      );
      if (choice !== "Stop and listen") {
        return;
      }
    }
  }
  const previous = source;
  const ayah = { name: `${station.name} (ayah ${n})`, live: false, urls: [station.ayahUrl(n)] };
  const restore = () => {
    if (source === ayah) {
      source = previous; // so Play afterwards replays what you had, not this ayah
    }
  };
  source = ayah;
  await start(true, restore);
  if (!isPlaying()) {
    // the verse never started (offline, no player, no audio): put things back
    restore();
    if (isSuspended()) {
      resume();
    }
  }
}
