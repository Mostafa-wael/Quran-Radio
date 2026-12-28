import * as vscode from "vscode";
import { RecitedStation, categories, liveStations, reciters, stations, surahs, surahNumber } from "./catalog";
import { getPlayer } from "./config";
import { isPlaying, isSuspended, play, resume, stop, suspend } from "./player";
import { firstPlayable } from "./probe";

let log: (msg: string) => void = () => undefined;
export function setLog(fn: (msg: string) => void) {
  log = fn;
}

// What play() plays. Every source is probed before the player starts.
let sourceChanged: vscode.EventEmitter<void> | undefined;
const changed = () => (sourceChanged ??= new vscode.EventEmitter<void>());
/** Fires when the user picks another radio or reciter. */
export const onSourceChange: vscode.Event<void> = (listener, thisArgs, disposables) => changed().event(listener, thisArgs, disposables);
/** Name of the station or recitation Play will start. */
export function currentSourceName(): string {
  return source.name;
}

const defaultSource = { name: "Amazing short Recitations", urls: ["https://qurango.net/radio/tarateel"] };
let source = defaultSource;

const sourceKey = "quranradio.source";
let state: vscode.Memento | undefined;

const liveSource = (name: string, url: string) => ({ name, urls: [url] });

/**
 * Called once from activate: brings back the radio or reciter picked in an earlier session.
 * Anything missing, unknown (a station that was removed or renamed) or invalid keeps the default. Never throws.
 * The returned Disposable releases the source-change emitter.
 */
export function restoreSource(memento: vscode.Memento): vscode.Disposable {
  state = memento;
  source = defaultSource;
  try {
    const saved = memento.get<{ station?: unknown; surah?: unknown }>(sourceKey);
    const station = saved && typeof saved === "object" ? stations.find((s) => s.name === saved.station) : undefined;
    if (station?.kind === "live") {
      source = liveSource(station.name, station.url);
    } else if (station?.kind === "recited" && typeof saved?.surah === "number" && Number.isInteger(saved.surah) && saved.surah >= 1 && saved.surah <= 114) {
      source = surahSource(station, saved.surah);
    }
  } catch (err) {
    log(`could not restore the radio: ${err}`);
  }
  changed().fire();
  return {
    dispose: () => {
      sourceChanged?.dispose();
      sourceChanged = undefined;
    },
  };
}

async function saveSource(station: string, surah?: number) {
  try {
    await state?.update(sourceKey, surah === undefined ? { station } : { station, surah });
  } catch (err) {
    log(`could not save the radio: ${err}`);
  }
}

const surahSource = (station: RecitedStation, n: number) => ({
  name: `${station.name} (surah ${n})`,
  urls: station.fallbackUrl ? [station.url(n), station.fallbackUrl(n)] : [station.url(n)],
});

/** Bumped by every start and every stop, so a start that is no longer the latest knows to give up. */
let startId = 0;

/** Command: quranradio.play */
export async function playStream() {
  await start(false);
}

/** Plays `source`. With `overlay`, what is playing is paused and resumes when this ends. `onEnd` runs when it ends, however it ends. */
async function start(overlay: boolean, onEnd?: () => void) {
  const id = ++startId;
  const resolved = getPlayer();
  if (!resolved) {
    vscode.window.showErrorMessage(
      'Quran Radio: no supported media player found. Install VLC, mpv, ffplay or mpg123, or set "quranradio.player" and "quranradio.playerPath".'
    );
    return;
  }
  const { player, command } = resolved;
  const { name, urls } = source;
  await vscode.window.withProgress({ location: vscode.ProgressLocation.Window, title: "Quran Radio: connecting" }, async () => {
    const url = await firstPlayable(urls);
    if (id !== startId) {
      log(`start of "${name}" cancelled`);
      return;
    }
    log(url ? `source: ${url}` : `no playable source for "${name}"`);
    if (!url) {
      vscode.window.showErrorMessage(`Quran Radio: can't reach "${name}". Check your internet connection, or pick another radio or reciter.`);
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
  });
}

/** Command: quranradio.stop. Only stops the player this extension started. */
export async function stopStream() {
  log("stop");
  startId++; // cancels a start that is still connecting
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
    source = liveSource(station.name, station.url);
    await saveSource(station.name);
  } else {
    const picked = await vscode.window.showQuickPick(surahs, { placeHolder: "Choose a surah" });
    const n = picked && surahNumber(picked);
    if (!n) {
      return;
    }
    source = surahSource(station, n);
    await saveSource(station.name, n);
  }
  changed().fire();
  vscode.window.showInformationMessage("Current radio is: " + station.name);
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
  const ayah = { name: `${station.name} (ayah ${n})`, urls: [station.ayahUrl(n)] };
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
