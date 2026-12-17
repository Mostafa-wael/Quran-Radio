import * as vscode from "vscode";
import { defaultVlcPath } from "./player";

export const appName = "quranradio";

const settings = () => vscode.workspace.getConfiguration(appName);

/** "vlc_path" setting, else the default VLC path for this OS. Read on every play. */
export function getVlcPath(): string {
  return settings().get<string>("vlc_path") || defaultVlcPath();
}

/** Reminder interval in hours; 0 or unset means off. */
export function getReminderHours(): number {
  return Number(settings().get("reminderInterval")) || 0;
}
