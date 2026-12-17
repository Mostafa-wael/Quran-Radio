import * as vscode from "vscode";
import { changeRadio, playStream, stopStream } from "./radio";
import { startReminder } from "./reminder";
import { showStopped } from "./statusBar";

export function activate(context: vscode.ExtensionContext) {
  context.subscriptions.push(
    vscode.commands.registerCommand("quranradio.play", playStream),
    vscode.commands.registerCommand("quranradio.stop", stopStream),
    vscode.commands.registerCommand("quranradio.changeRadio", changeRadio),
    showStopped(),
    startReminder(),
  );
}

export function deactivate() {
  stopStream();
}
