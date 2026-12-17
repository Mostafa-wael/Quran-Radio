import * as vscode from "vscode";
import { appName, getReminderHours } from "./config";

const message = "Have you listened to Quran today?\n\n  ﴾الَّذِينَ آمَنُوا وَتَطْمَئِنُّ قُلُوبُهُم بِذِكْرِ اللَّهِ ۗ أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ﴿";

/**
 * Shows the reminder every "reminderInterval" hours, restarting when the setting changes.
 */
export function startReminder(): vscode.Disposable {
  let timer: ReturnType<typeof setInterval> | undefined;
  const schedule = () => {
    if (timer) {
      clearInterval(timer);
      timer = undefined;
    }
    const hours = getReminderHours();
    if (hours > 0) {
      timer = setInterval(() => vscode.window.showInformationMessage(message), hours * 60 * 60 * 1000);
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
