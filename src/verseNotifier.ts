import * as path from "path";
import * as vscode from "vscode";
import { appName, getVerseMinutes, getVerseTranslation } from "./config";
import { playSurah } from "./radio";
import { formatVerse, loadVerses, locate, randomAyahNumber } from "./verse";

const maxTimerMs = 2 ** 31 - 1; // setInterval fires at once beyond this

/**
 * Shows a random verse every "verseInterval" minutes (first one after one interval), restarting when the settings change.
 * `show` is the quranradio.showVerse command.
 */
export function startVerseNotifier(extensionPath: string, log: (msg: string) => void) {
  const show = (): void => {
    try {
      const dir = path.join(extensionPath, "data");
      const arabic = loadVerses(path.join(dir, "quran-uthmani.json"), log);
      if (!arabic) {
        return;
      }
      const edition = getVerseTranslation();
      const translation = edition === "none" ? undefined : loadVerses(path.join(dir, `${edition}.json`), log);
      const n = randomAyahNumber();
      const text = formatVerse(n, arabic[n - 1], translation && translation[n - 1]);
      const { surah } = locate(n);
      vscode.window.showInformationMessage(text, "Another verse", "Listen to this surah", "Turn off").then((choice) => {
        if (choice === "Another verse") {
          show();
        } else if (choice === "Listen to this surah") {
          return playSurah(surah);
        } else if (choice === "Turn off") {
          return vscode.workspace.getConfiguration(appName).update("verseInterval", 0, vscode.ConfigurationTarget.Global);
        }
      }).then(undefined, (err) => log(`verse action failed: ${err}`));
    } catch (err) {
      log(`could not show a verse: ${err}`);
    }
  };

  let timer: ReturnType<typeof setInterval> | undefined;
  const schedule = () => {
    if (timer) {
      clearInterval(timer);
      timer = undefined;
    }
    const minutes = getVerseMinutes();
    if (minutes > 0) {
      timer = setInterval(show, Math.min(minutes * 60 * 1000, maxTimerMs));
    }
  };
  schedule();
  const listener = vscode.workspace.onDidChangeConfiguration((e) => {
    if (e.affectsConfiguration(`${appName}.verseInterval`)) {
      schedule();
    }
  });
  return {
    show,
    dispose: () => {
      listener.dispose();
      if (timer) {
        clearInterval(timer);
      }
    },
  };
}
