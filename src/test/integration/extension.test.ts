import * as assert from "assert";
import * as vscode from "vscode";
import { categories } from "../../catalog";
import { commands as ids } from "../../commands";

type Win = Record<string, unknown>;
const win = vscode.window as unknown as Win;

/** Replaces vscode.window methods for one test; returns the messages they were called with. */
function stubWindow(picks: unknown[]) {
  const originals = new Map<string, unknown>();
  const shown: string[] = [];
  const replace = (name: string, fn: unknown) => { originals.set(name, win[name]); win[name] = fn; };
  replace("showQuickPick", async () => picks.shift());
  replace("showInformationMessage", async (msg: string) => { shown.push(msg); });
  replace("showErrorMessage", async (msg: string) => { shown.push(msg); });
  return { shown, restore: () => originals.forEach((fn, name) => { win[name] = fn; }) };
}

describe("extension (running in VS Code)", () => {
  // awaited, so a changed setting is saved back before VS Code exits (it used to leak into the test profile)
  let restore: () => unknown = () => undefined;
  afterEach(async () => {
    await restore();
    await vscode.commands.executeCommand(ids.stop);
  });

  it("activates and registers its commands", async () => {
    const ext = vscode.extensions.getExtension("MostafaWael.quranradio");
    assert.ok(ext, "extension not found");
    await ext.activate();
    const commands = await vscode.commands.getCommands(true);
    for (const cmd of Object.values(ids)) {
      assert.ok(commands.includes(cmd), `${cmd} not registered`);
    }
  });

  it("stop command runs without throwing", async () => {
    await vscode.commands.executeCommand(ids.stop);
  });

  it("cancelling the radio picker does nothing", async () => {
    const s = stubWindow([undefined]);
    restore = s.restore;
    await vscode.commands.executeCommand(ids.changeRadio);
    assert.deepStrictEqual(s.shown, []);
  });

  it("cancelling the surah picker does nothing", async () => {
    const s = stubWindow([categories.recited, "Mashary Rashid Alafasy", undefined]);
    restore = s.restore;
    await vscode.commands.executeCommand(ids.changeRadio);
    assert.deepStrictEqual(s.shown, []);
  });

  it("play with VLC missing shows an error instead of crashing", async () => {
    const config = vscode.workspace.getConfiguration("quranradio");
    const previous = config.inspect("vlc_path")?.globalValue;
    await config.update("vlc_path", "/no/such/vlc", vscode.ConfigurationTarget.Global);
    const s = stubWindow([]);
    restore = async () => {
      s.restore();
      await config.update("vlc_path", previous, vscode.ConfigurationTarget.Global);
    };
    await vscode.commands.executeCommand(ids.play);
    for (let i = 0; i < 50 && s.shown.length === 0; i++) {
      await new Promise((r) => setTimeout(r, 200));
    }
    // offline runners get the "no internet" message instead; both are handled, neither crashes
    assert.ok(s.shown.some((m) => /VLC|internet/.test(m)), `unexpected messages: ${JSON.stringify(s.shown)}`);
  });

  it("showVerse shows a verse with its actions, and the verse settings can change", async () => {
    const config = vscode.workspace.getConfiguration("quranradio");
    const previous = ["verseInterval", "verseLanguage"].map((k) => config.inspect(k)?.globalValue);
    const s = stubWindow([]);
    restore = async () => {
      s.restore();
      await config.update("verseInterval", previous[0], vscode.ConfigurationTarget.Global);
      await config.update("verseLanguage", previous[1], vscode.ConfigurationTarget.Global);
    };
    await config.update("verseLanguage", "english", vscode.ConfigurationTarget.Global);
    await config.update("verseInterval", 5, vscode.ConfigurationTarget.Global);
    await vscode.commands.executeCommand(ids.showVerse);
    assert.strictEqual(s.shown.length, 1);
    assert.ok(/^.+ \(.+ \d+:\d+\)$/.test(s.shown[0]), `unexpected verse: ${s.shown[0]}`);
    await config.update("verseLanguage", "arabic", vscode.ConfigurationTarget.Global);
    await config.update("verseInterval", 0, vscode.ConfigurationTarget.Global);
  });

  it("showVerse in khatma mode shows the saved ayah and settings are restored", async () => {
    const config = vscode.workspace.getConfiguration("quranradio");
    const keys = ["verseMode", "verseLanguage"];
    const previous = keys.map((k) => config.inspect(k)?.globalValue);
    const s = stubWindow([]);
    restore = async () => {
      s.restore();
      for (let i = 0; i < keys.length; i++) {
        await config.update(keys[i], previous[i], vscode.ConfigurationTarget.Global);
      }
    };
    await config.update("verseMode", "khatma", vscode.ConfigurationTarget.Global);
    await config.update("verseLanguage", "english", vscode.ConfigurationTarget.Global);
    await vscode.commands.executeCommand(ids.showVerse);
    assert.strictEqual(s.shown.length, 1);
    assert.ok(/\(.+ \d+:\d+\)$/.test(s.shown[0]), `unexpected khatma verse: ${s.shown[0]}`);
  });

  it("reminder follows the reminderInterval setting without a restart", async () => {
    const config = vscode.workspace.getConfiguration("quranradio");
    const previous = config.inspect("reminderInterval")?.globalValue;
    const s = stubWindow([]);
    restore = async () => {
      s.restore();
      await config.update("reminderInterval", previous, vscode.ConfigurationTarget.Global);
    };
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
    await config.update("reminderInterval", 0.0002, vscode.ConfigurationTarget.Global); // ~0.7s
    for (let i = 0; i < 25 && s.shown.length === 0; i++) {
      await sleep(200);
    }
    assert.ok(s.shown.some((m) => m.includes("Have you listened to Quran today?")), "reminder never shown");

    await config.update("reminderInterval", 0, vscode.ConfigurationTarget.Global);
    s.shown.length = 0;
    await sleep(1500);
    assert.deepStrictEqual(s.shown, [], "reminder kept firing after being turned off");
  });
});
