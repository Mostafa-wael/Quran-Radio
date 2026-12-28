import * as path from "path";
import * as vscode from "vscode";
import { appName, getVerseLanguage, getVerseMinutes, getVerseMode } from "./config";
import { ayahCounts, surahNumber, surahs } from "./catalog";
import { playAyah } from "./radio";
import { ayahChoices, buttonsForHost, ayahNumber, formatKhatma, formatVerse, icons, khatmaButtons, khatmaIntro, khatmaPosition, loadVerses, locate, randomAyahNumber, randomButtons, stepAyah } from "./verse";

const maxTimerMs = 2 ** 31 - 1; // setInterval fires at once beyond this

const khatmaKey = "quranradio.khatmaAyah";
const switchLabel = "Switch to khatma";

/**
 * Shows a verse every "verseInterval" minutes (first one after one interval), restarting when the settings change.
 * Random mode shows a random verse; khatma mode walks the Quran in order. `show` is the quranradio.showVerse command.
 */
export function startVerseNotifier(context: vscode.ExtensionContext, log: (msg: string) => void) {
  let pendingSince = 0; // when the verse notification still open was shown; 0 if none. The timer skips ticks meanwhile, so they do not stack up
  let intervalMs = 0;

  // Shows a notification and runs `onChoice` with the pressed button; keeps the pendingSince guard and error handling in one place.
  const present = (text: string, buttons: string[], onChoice: (choice: string | undefined) => unknown): void => {
    const mine = pendingSince = Date.now();
    vscode.window.showInformationMessage(text, ...buttonsForHost(buttons, vscode.env.appName, vscode.env.uriScheme, vscode.env.appRoot)).then((choice) => {
      if (pendingSince === mine) { // an older notification closing must not clear a newer one's guard
        pendingSince = 0;
      }
      return onChoice(choice);
    }).then(undefined, (err) => {
      if (pendingSince === mine) { // not replaced by a newer notification
        pendingSince = 0;
      }
      log(`verse action failed: ${err}`);
    });
  };

  const savePosition = async (n: number): Promise<void> => {
    try {
      await context.globalState.update(khatmaKey, n);
    } catch (err) {
      log(`could not save khatma position: ${err}`);
    }
  };

  const loadText = (): { verses: string[]; language: "arabic" | "english" } | undefined => {
    const language = getVerseLanguage();
    const verses = loadVerses(path.join(context.extensionPath, "data", language === "arabic" ? "quran-uthmani.json" : "en.sahih.json"), log);
    return verses ? { verses, language } : undefined;
  };

  const showRandom = (): void => {
    const data = loadText();
    if (!data) {
      return;
    }
    const n = randomAyahNumber();
    present(formatVerse(n, data.verses[n - 1], data.language), randomButtons(), async (choice) => {
      if (choice === icons.another) {
        show();
      } else if (choice === icons.listen) {
        return playAyah(n);
      } else if (choice === icons.khatma) {
        return offerKhatma();
      }
    });
  };

  const place = (n: number): string => {
    const { surah, ayah } = locate(n);
    return `${surahs[surah - 1]} ${surah}:${ayah}`;
  };

  // Asks for a surah, then an ayah in it; the global ayah number, or undefined when the user cancels either step.
  const pickAyah = async (n: number): Promise<number | undefined> => {
    const here = locate(n);
    const picked = await vscode.window.showQuickPick(surahs, { placeHolder: `Jump to a surah (you are at ${place(n)})` });
    const surah = picked ? surahNumber(picked) : undefined;
    if (!surah) {
      return undefined;
    }
    const choice = await vscode.window.showQuickPick(ayahChoices(surah, loadText()?.verses), {
      placeHolder: `Choose the ayah in ${surahs[surah - 1]} (1 to ${ayahCounts[surah - 1]}). You are at ${here.surah}:${here.ayah}`,
      matchOnDescription: true,
    });
    return choice ? ayahNumber(surah, choice.ayah) : undefined;
  };

  // Saves the ayah after `n` and says so when the Quran wraps around; returns that ayah.
  const advance = async (n: number): Promise<number> => {
    const next = stepAyah(n, 1);
    await savePosition(next.n);
    if (next.wrapped) {
      vscode.window.showInformationMessage("You finished the Quran. Starting again from Al-Fatiha.");
    }
    return next.n;
  };

  const showKhatma = (n: number): void => {
    const data = loadText();
    if (!data) {
      log("khatma: verse data unavailable");
      return;
    }
    present(formatKhatma(n, data.verses, data.language), khatmaButtons(), async (choice) => {
      if (choice === icons.read) {
        await advance(n); // done reading: the notification closes, the next ayah comes at the next timer tick
      } else if (choice === icons.next) {
        showKhatma(await advance(n));
      } else if (choice === icons.previous) {
        const prev = stepAyah(n, -1);
        await savePosition(prev.n);
        showKhatma(prev.n);
      } else if (choice === icons.listen) {
        return playAyah(n);
      } else if (choice === icons.jump) {
        pendingSince = Date.now(); // hold the guard while the pickers are open; the next showKhatma sets it again
        let target: number | undefined;
        try {
          target = await pickAyah(n);
        } finally {
          pendingSince = 0;
        }
        if (target === undefined) {
          showKhatma(n);
        } else {
          await savePosition(target);
          vscode.window.showInformationMessage(`Jumped to ${place(target)}. You were at ${place(n)}.`);
          showKhatma(target);
        }
      }
      // closing the notification with its X keeps the same ayah, shown again at the next interval
    });
  };

  const show = (): void => {
    try {
      if (getVerseMode() === "khatma") {
        showKhatma(khatmaPosition(context.globalState.get(khatmaKey)));
      } else {
        showRandom();
      }
    } catch (err) {
      pendingSince = 0;
      log(`could not show a verse: ${err}`);
    }
  };

  // Explains khatma mode in a modal; on "Switch to khatma" saves the mode (user settings, and workspace settings when the workspace overrides it) and shows the saved ayah.
  const offerKhatma = async (): Promise<void> => {
    const mine = pendingSince = Date.now(); // hold the guard while the modal is open
    let choice: string | undefined;
    try {
      choice = await vscode.window.showInformationMessage(khatmaIntro(getVerseMinutes()), { modal: true }, switchLabel);
    } finally {
      if (pendingSince === mine) {
        pendingSince = 0;
      }
    }
    if (choice !== switchLabel) {
      return;
    }
    try {
      const cfg = vscode.workspace.getConfiguration(appName);
      await cfg.update("verseMode", "khatma", vscode.ConfigurationTarget.Global);
      if (cfg.inspect("verseMode")?.workspaceValue !== undefined) {
        await cfg.update("verseMode", "khatma", vscode.ConfigurationTarget.Workspace);
      }
    } catch (err) {
      log(`could not switch to khatma: ${err}`);
      vscode.window.showWarningMessage("Could not change Verse Mode. Set it in the Quran Radio settings.");
      return;
    }
    showKhatma(khatmaPosition(context.globalState.get(khatmaKey)));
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
