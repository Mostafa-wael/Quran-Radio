import * as vscode from "vscode";
import { commands } from "./commands";
import { getState, onStateChange, PlayState } from "./player";

const item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, Number.MIN_SAFE_INTEGER);

function render(state: PlayState) {
  const playing = state === "playing";
  item.text = playing ? "◼ Quran Radio" : "▶ Quran Radio";
  item.tooltip = playing ? "◼ Stop playing" : "▶ Start playing";
  item.command = playing ? commands.stop : commands.play;
  item.show();
}

/** Shows the status bar button and keeps it in line with the player state. */
export function showStatusBar(): vscode.Disposable {
  render(getState());
  return vscode.Disposable.from(item, { dispose: onStateChange(render) });
}
