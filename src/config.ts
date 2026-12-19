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

/** Random verse interval in minutes; 0 means off, unset or invalid means the default of 60. */
export function getVerseMinutes(): number {
  const v = settings().get("verseInterval");
  return typeof v === "number" && v >= 0 ? v : 60;
}

/** Language of the verse, "arabic" unless set to "english". */
export function getVerseLanguage(): "arabic" | "english" {
  return settings().get<string>("verseLanguage") === "english" ? "english" : "arabic";
}
