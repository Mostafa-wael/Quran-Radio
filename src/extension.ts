import * as vscode from "vscode";
import { commands } from "./commands";
import { changeRadio, playStream, setLog, stopStream } from "./radio";
import { startReminder } from "./reminder";
import { showStatusBar } from "./statusBar";

export function activate(context: vscode.ExtensionContext) {
  const channel = vscode.window.createOutputChannel("Quran Radio");
  setLog((msg) => channel.appendLine(`${new Date().toISOString()} ${msg}`));
  context.subscriptions.push(
    channel,
    vscode.commands.registerCommand(commands.play, playStream),
    vscode.commands.registerCommand(commands.stop, stopStream),
    vscode.commands.registerCommand(commands.changeRadio, changeRadio),
    showStatusBar(),
    startReminder(),
  );
}

export function deactivate() {
  stopStream();
}
