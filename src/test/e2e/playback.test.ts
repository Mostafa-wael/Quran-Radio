// Manual pre-release check: real VS Code + real VLC + real streams. Plays about 20 s of audio.
// Not run in CI (no VLC or audio there). Run with `npm run test:e2e` on Linux. See RELEASING.md.
import * as assert from "assert";
import * as vscode from "vscode";
import { spawn, execSync, ChildProcess } from "child_process";
import { categories } from "../../catalog";
import { commands as ids } from "../../commands";
import { findPlayer } from "../../player";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Running processes named `name`, as "pid command line". */
function running(name: string): string[] {
  try {
    return execSync(`pgrep -ax ${name}`, { encoding: "utf8" }).split("\n").filter((l) => l);
  } catch {
    return []; // pgrep exits 1 when nothing matches
  }
}
const vlcs = () => running("vlc");
const playing = (needle: string) => vlcs().filter((l) => l.includes(needle));

describe("playback with real VLC (manual pre-release check)", function () {
  let bystander: ChildProcess | undefined;

  before(async function () {
    if (process.platform !== "linux") {
      this.skip();
    }
    await vscode.extensions.getExtension("MostafaWael.quranradio")!.activate();
    await vscode.workspace.getConfiguration("quranradio").update("vlc_path", undefined, vscode.ConfigurationTarget.Global);
    // stands in for a VLC the user opened themselves
    bystander = spawn(findPlayer("vlc") ?? "vlc", ["--intf", "dummy"], { stdio: "ignore" });
    await sleep(3000);
  });

  after(() => {
    bystander?.kill();
  });

  it("play starts the default live radio and keeps streaming", async () => {
    await vscode.commands.executeCommand(ids.play);
    await sleep(15000);
    assert.strictEqual(playing("qurango.net/radio/tarateel").length, 1, `live radio not playing after 15s: ${JSON.stringify(vlcs())}`);
  });

  it("stop ends our player but leaves the user's VLC running", async () => {
    await vscode.commands.executeCommand(ids.stop);
    await sleep(3000);
    assert.strictEqual(playing("qurango.net/radio/tarateel").length, 0, "player still running after stop");
    assert.strictEqual(bystander?.exitCode, null, "user's VLC was killed");
  });

  it("change radio to a reciter and surah plays that surah", async () => {
    const win = vscode.window as unknown as Record<string, unknown>;
    const original = win.showQuickPick;
    const picks: unknown[] = [categories.recited, "Mashary Rashid Alafasy", "Al-Fatihah"];
    win.showQuickPick = async () => picks.shift();
    try {
      await vscode.commands.executeCommand(ids.changeRadio);
    } finally {
      win.showQuickPick = original;
    }
    await sleep(8000);
    assert.strictEqual(playing("ar.alafasy/1.mp3").length, 1, "surah not playing");
    await vscode.commands.executeCommand(ids.stop);
    await sleep(3000);
    assert.strictEqual(playing("ar.alafasy").length, 0, "surah player still running after stop");
    assert.strictEqual(bystander?.exitCode, null, "user's VLC was killed");
  });

  it("listening to a verse pauses what is playing and resumes it afterwards", async function () {
    const state = (line: string) => execSync(`ps -o stat= -p ${line.split(" ")[0]}`, { encoding: "utf8" }).trim();
    const surah = () => playing("audio-surah/128/ar.alafasy/1.mp3");
    const ayah = () => playing("audio/128/ar.alafasy/1.mp3"); // Math.random() = 0 below picks 1:1, a few seconds long
    const win = vscode.window as unknown as Record<string, unknown>;
    const originalInfo = win.showInformationMessage;
    const originalRandom = Math.random;
    // press "🔊" on the verse notification, ignore other messages
    win.showInformationMessage = async (_msg: string, ...items: string[]) => (items.includes("🔊") ? "🔊" : undefined);
    try {
      await vscode.commands.executeCommand(ids.play);
      await sleep(8000);
      assert.strictEqual(surah().length, 1, `surah not playing: ${JSON.stringify(vlcs())}`);
      assert.ok(!state(surah()[0]).startsWith("T"), "surah should be running before the verse");

      Math.random = () => 0;
      await vscode.commands.executeCommand(ids.showVerse);
      await sleep(5000);
      assert.strictEqual(ayah().length, 1, `verse audio not playing: ${JSON.stringify(vlcs())}`);
      assert.ok(state(surah()[0]).startsWith("T"), "surah should be paused while the verse plays");

      for (let i = 0; i < 20 && ayah().length > 0; i++) {
        await sleep(1000);
      }
      assert.strictEqual(ayah().length, 0, "verse audio did not finish");
      await sleep(1000);
      assert.strictEqual(surah().length, 1, "surah was lost");
      assert.ok(!state(surah()[0]).startsWith("T"), "surah should have resumed");
    } finally {
      Math.random = originalRandom;
      win.showInformationMessage = originalInfo;
      await vscode.commands.executeCommand(ids.stop);
      await sleep(3000);
    }
    assert.strictEqual(playing("ar.alafasy").length, 0, "player still running after stop");
  });
});

for (const name of ["ffplay", "mpg123"]) {
  describe(`playback with real ${name} (manual pre-release check)`, function () {
    const config = () => vscode.workspace.getConfiguration("quranradio");
    const live = "qurango.net/radio/tarateel";
    const procs = () => running(name).filter((l) => l.includes(live));

    before(async function () {
      if (process.platform !== "linux" || !findPlayer(name)) {
        this.skip();
      }
      await vscode.extensions.getExtension("MostafaWael.quranradio")!.activate();
      await config().update("player", name, vscode.ConfigurationTarget.Global);
    });

    after(async () => {
      await config().update("player", undefined, vscode.ConfigurationTarget.Global);
    });

    it(`playing the live radio starts ${name}, stop ends it`, async () => {
      // the VLC suite leaves another station selected, so pick the live one; changeRadio starts playback itself
      const win = vscode.window as unknown as Record<string, unknown>;
      const original = win.showQuickPick;
      const picks: unknown[] = [categories.live, "Amazing short Recitations"];
      win.showQuickPick = async () => picks.shift();
      try {
        await vscode.commands.executeCommand(ids.changeRadio);
      } finally {
        win.showQuickPick = original;
      }
      await sleep(15000);
      assert.strictEqual(procs().length, 1, `live radio not playing after 15s: ${JSON.stringify(running(name))}`);
      await vscode.commands.executeCommand(ids.stop);
      await sleep(3000);
      assert.strictEqual(procs().length, 0, `${name} still running after stop`);
    });
  });
}
