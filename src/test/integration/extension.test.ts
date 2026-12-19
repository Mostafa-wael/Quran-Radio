// Smoke tests in a real VS Code. Flows (pickers, play errors, khatma, timers) are unit tests against the fake vscode
// in src/test/unit; keep only what a fake cannot prove: real activation and real settings events.
import * as assert from "assert";
import * as vscode from "vscode";
import { commands as ids } from "../../commands";

type Win = Record<string, unknown>;
const win = vscode.window as unknown as Win;
const config = () => vscode.workspace.getConfiguration("quranradio");
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe("extension (running in VS Code)", () => {
  const originals = new Map<string, unknown>();
  const previous = new Map<string, unknown>();
  const shown: string[] = [];

  /** Records the messages the extension shows instead of displaying them. */
  function captureMessages() {
    for (const name of ["showInformationMessage", "showErrorMessage"]) {
      originals.set(name, win[name]);
      win[name] = async (msg: string) => void shown.push(msg);
    }
  }
  /** Sets a user setting for one test; afterEach puts it back. */
  async function setting(key: string, value: unknown) {
    previous.set(key, config().inspect(key)?.globalValue);
    await config().update(key, value, vscode.ConfigurationTarget.Global);
  }

  afterEach(async () => {
    originals.forEach((fn, name) => {
      win[name] = fn;
    });
    originals.clear();
    for (const [key, value] of previous) {
      await config().update(key, value, vscode.ConfigurationTarget.Global); // awaited, so it is saved before VS Code exits
    }
    previous.clear();
    shown.length = 0;
    await vscode.commands.executeCommand(ids.stop);
  });

  it("activates and registers its commands", async () => {
    const ext = vscode.extensions.getExtension("MostafaWael.quranradio");
    assert.ok(ext, "extension not found");
    await ext.activate();
    const registered = await vscode.commands.getCommands(true);
    for (const cmd of Object.values(ids)) {
      assert.ok(registered.includes(cmd), `${cmd} not registered`);
    }
  });

  it("showVerse shows a real verse using the real settings", async () => {
    captureMessages();
    await setting("verseLanguage", "english");
    await setting("verseInterval", 0);
    await vscode.commands.executeCommand(ids.showVerse);
    assert.strictEqual(shown.length, 1);
    assert.ok(/^.+ \(.+ \d+:\d+\)$/.test(shown[0]), `unexpected verse: ${shown[0]}`);
  });

  it("reminder follows the reminderInterval setting without a restart", async () => {
    captureMessages();
    await setting("reminderInterval", 0.0002); // ~0.7s
    for (let i = 0; i < 25 && shown.length === 0; i++) {
      await sleep(200);
    }
    assert.ok(shown.some((m) => m.includes("Have you listened to Quran today?")), "reminder never shown");
    await setting("reminderInterval", 0);
    shown.length = 0;
    await sleep(1500);
    assert.deepStrictEqual(shown, [], "reminder kept firing after being turned off");
  });
});
