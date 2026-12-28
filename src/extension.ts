import * as vscode from "vscode";
import { commands } from "./commands";
import { changeRadio, playStream, restoreSource, setLog, stopStream } from "./radio";
import { startReminder } from "./reminder";
import { showStatusBar } from "./statusBar";
import { startVerseNotifier } from "./verseNotifier";

export function activate(context: vscode.ExtensionContext) {
  const channel = vscode.window.createOutputChannel("Quran Radio");
  const log = (msg: string) => channel.appendLine(`${new Date().toISOString()} ${msg}`);
  setLog(log);
  restoreSource(context.globalState);
  const verses = startVerseNotifier(context, log);
  context.subscriptions.push(
    channel,
    vscode.commands.registerCommand(commands.play, playStream),
    vscode.commands.registerCommand(commands.stop, stopStream),
    vscode.commands.registerCommand(commands.changeRadio, changeRadio),
    vscode.commands.registerCommand(commands.showVerse, verses.show),
    verses,
    showStatusBar(),
    startReminder(),
  );
}

export function deactivate() {
  stopStream();
}
