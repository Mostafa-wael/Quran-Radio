import * as vscode from "vscode";

const item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, Number.MIN_SAFE_INTEGER);

export function showStopped(): vscode.Disposable {
  return show("▶ Quran Radio", "▶ Start playing", "quranradio.play");
}

export function showPlaying(): vscode.Disposable {
  return show("◼ Quran Radio", "◼ Stop playing", "quranradio.stop");
}

function show(text: string, tooltip: string, command: string): vscode.Disposable {
  item.text = text;
  item.tooltip = tooltip;
  item.command = command;
  item.show();
  return item;
}
