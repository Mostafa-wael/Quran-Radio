import * as vscode from "vscode";
import { commands } from "./commands";
import { getState, onStateChange, PlayState } from "./player";
import { currentSourceName, onSourceChange } from "./radio";
import { statusTooltip } from "./statusText";

function render(item: vscode.StatusBarItem, changeItem: vscode.StatusBarItem, state: PlayState) {
  const playing = state === "playing";
  item.text = playing ? "◼ Quran Radio" : "▶ Quran Radio";
  item.tooltip = statusTooltip(playing, currentSourceName());
  item.command = playing ? commands.stop : commands.play;
  item.show();
  changeItem.show();
}

/** Shows the status bar buttons and keeps them in line with the player state and the chosen radio. */
export function showStatusBar(): vscode.Disposable {
  // Lower priority is further right: the change button sits right after the play button.
  const item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, Number.MIN_SAFE_INTEGER + 1);
  const changeItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, Number.MIN_SAFE_INTEGER);
  changeItem.text = "$(chevron-down)";
  changeItem.tooltip = "Change radio or reciter";
  changeItem.command = commands.changeRadio;
  const draw = (state: PlayState) => render(item, changeItem, state);
  draw(getState());
  return vscode.Disposable.from(item, changeItem, onSourceChange(() => draw(getState())), { dispose: onStateChange(draw) });
}
