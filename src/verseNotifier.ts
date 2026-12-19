import * as path from "path";
import * as vscode from "vscode";
import { appName, getVerseLanguage, getVerseMinutes } from "./config";
import { playAyah } from "./radio";
import { formatVerse, loadVerses, randomAyahNumber } from "./verse";

const maxTimerMs = 2 ** 31 - 1; // setInterval fires at once beyond this

/**
 * Shows a random verse every "verseInterval" minutes (first one after one interval), restarting when the settings change.
 * `show` is the quranradio.showVerse command.
 */
export function startVerseNotifier(extensionPath: string, log: (msg: string) => void) {
  let pendingSince = 0; // when the verse notification still open was shown; 0 if none. The timer skips ticks meanwhile, so they do not stack up
  let intervalMs = 0;
  const show = (): void => {
    try {
      const language = getVerseLanguage();
      const verses = loadVerses(path.join(extensionPath, "data", language === "arabic" ? "quran-uthmani.json" : "en.sahih.json"), log);
      if (!verses) {
        return;
      }
      const n = randomAyahNumber();
      const text = formatVerse(n, verses[n - 1], language);
      pendingSince = Date.now();
      vscode.window.showInformationMessage(text, "Another verse", "Listen to this verse", "Turn off").then((choice) => {
        pendingSince = 0;
        if (choice === "Another verse") {
          show();
        } else if (choice === "Listen to this verse") {
          return playAyah(n);
        } else if (choice === "Turn off") {
          return turnOff();
        }
      }).then(undefined, (err) => { pendingSince = 0; log(`verse action failed: ${err}`); });
    } catch (err) {
      pendingSince = 0;
      log(`could not show a verse: ${err}`);
    }
  };

  // Writes 0 to user settings, and to workspace settings too when the workspace overrides the value (it would win otherwise).
  const turnOff = async () => {
    const cfg = vscode.workspace.getConfiguration(appName);
    await cfg.update("verseInterval", 0, vscode.ConfigurationTarget.Global);
    if (cfg.inspect("verseInterval")?.workspaceValue !== undefined) {
      await cfg.update("verseInterval", 0, vscode.ConfigurationTarget.Workspace);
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
      intervalMs = Math.min(minutes * 60 * 1000, maxTimerMs);
      // An unanswered notification skips the next ticks, but not forever: after three intervals show a new one.
      timer = setInterval(() => (!pendingSince || Date.now() - pendingSince > 3 * intervalMs) && show(), intervalMs);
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
