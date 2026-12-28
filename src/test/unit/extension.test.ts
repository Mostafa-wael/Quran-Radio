import * as assert from "assert";
import { mock } from "node:test";
import * as path from "path";
import type * as vscode from "vscode";
import { commands as ids } from "../../commands";
import { activate, deactivate } from "../../extension";
import * as radio from "../../radio";
import { fake } from "./helpers/fakeVscode";
import { stubExports } from "./helpers/stub";

describe("activation", () => {
  let calls: string[];
  let context: vscode.ExtensionContext;
  let restore: () => void;

  beforeEach(() => {
    fake.reset();
    calls = [];
    mock.timers.enable({ apis: ["setInterval"] });
    // activate() hands these functions to registerCommand, so they must be replaced before it runs
    restore = stubExports(radio, {
      playStream: async () => void calls.push("play"),
      stopStream: async () => void calls.push("stop"),
      changeRadio: async () => void calls.push("changeRadio"),
    });
    fake.presetConfig("verseInterval", 0);
    context = { subscriptions: [], extensionPath: path.resolve(__dirname, "../../.."), globalState: fake.globalState() } as unknown as vscode.ExtensionContext;
  });
  afterEach(() => {
    restore();
    mock.timers.reset();
  });

  it("registers every command id, and each one runs its handler", async () => {
    activate(context);
    assert.deepStrictEqual([...fake.commands.keys()].sort(), Object.values(ids).sort());
    for (const [id, expected] of [[ids.play, "play"], [ids.stop, "stop"], [ids.changeRadio, "changeRadio"]]) {
      await fake.commands.get(id)!();
      assert.strictEqual(calls.pop(), expected);
    }
    await fake.commands.get(ids.showVerse)!();
    assert.strictEqual(fake.shown.length, 1, "showVerse shows a verse");
    context.subscriptions.forEach((s) => s.dispose());
  });

  it("brings back the remembered radio from globalState on activation", () => {
    const given: unknown[] = [];
    const undo = stubExports(radio, { restoreSource: (state: unknown) => (given.push(state), { dispose: () => undefined }) });
    activate(context);
    undo();
    assert.deepStrictEqual(given, [context.globalState]);
    context.subscriptions.forEach((s) => s.dispose());
  });

  it("disposing its subscriptions removes the commands and stops the reminder and verse timers", () => {
    fake.presetConfig("reminderInterval", 1);
    fake.presetConfig("verseInterval", 1);
    activate(context);
    context.subscriptions.forEach((s) => s.dispose());
    assert.strictEqual(fake.commands.size, 0);
    mock.timers.tick(3 * 60 * 60 * 1000);
    assert.deepStrictEqual(fake.shown, []);
  });

  it("deactivate stops the player", () => {
    deactivate();
    assert.deepStrictEqual(calls, ["stop"]);
  });
});
