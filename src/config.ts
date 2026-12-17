import * as vscode from "vscode";
import { resolvePlayer } from "./player";

export const appName = "quranradio";

const settings = () => vscode.workspace.getConfiguration(appName);

/** The player and command from the settings, read on every play. Undefined when "auto" finds none installed. */
export function getPlayer() {
  const c = settings();
  return resolvePlayer({
    player: c.get<string>("player") || "auto",
    playerPath: c.get<string>("playerPath"),
    vlcPath: c.get<string>("vlc_path"),
  });
}

/** Reminder interval in hours; 0 or unset means off. */
export function getReminderHours(): number {
  return Number(settings().get("reminderInterval")) || 0;
}
