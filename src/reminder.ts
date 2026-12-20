import * as vscode from "vscode";
import { appName, getReminderHours } from "./config";
import { isPlaying } from "./player";

const maxTimerMs = 2 ** 31 - 1; // setInterval fires at once beyond this

/** Milliseconds between reminders for a number of hours, kept within what a timer accepts. */
export function reminderDelayMs(hours: number): number {
  return Math.min(hours * 60 * 60 * 1000, maxTimerMs);
}

const message = "Have you listened to Quran today?\n\n  ﴾الَّذِينَ آمَنُوا وَتَطْمَئِنُّ قُلُوبُهُم بِذِكْرِ اللَّهِ ۗ أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ﴿";

/**
 * Shows the reminder every "reminderInterval" hours, restarting when the setting changes.
 * It stays quiet while the radio is playing and does not stack: an unanswered reminder skips the next ticks.
 */
export function startReminder(): vscode.Disposable {
  let pendingSince = 0; // when the reminder still open was shown; 0 if none
  let timer: ReturnType<typeof setInterval> | undefined;
  const show = (): void => {
    const mine = pendingSince = Date.now();
    const done = () => {
      if (pendingSince === mine) {
        pendingSince = 0;
      }
    };
    try {
      vscode.window.showInformationMessage(message).then(done, done);
    } catch {
      done();
    }
  };
  const schedule = () => {
    if (timer) {
      clearInterval(timer);
      timer = undefined;
    }
    const hours = getReminderHours();
    if (hours > 0) {
      const delay = reminderDelayMs(hours);
      // An unanswered reminder skips the next ticks, but not forever: after three intervals show a new one.
      timer = setInterval(() => !isPlaying() && (!pendingSince || Date.now() - pendingSince > 3 * delay) && show(), delay);
    }
  };
  schedule();
  const listener = vscode.workspace.onDidChangeConfiguration((e) => {
    if (e.affectsConfiguration(`${appName}.reminderInterval`)) {
      schedule();
    }
  });
  return {
    dispose: () => {
      listener.dispose();
      if (timer) {
        clearInterval(timer);
      }
    },
  };
}
