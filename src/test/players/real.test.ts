// Tier 4: the real ffplay binary against a local audio server. No internet, display or audio device needed
// (SDL's dummy audio driver). Proves what the fake-process unit tests cannot: our args are accepted by the real
// player, it exits by itself at the end, and it survives SIGSTOP/SIGCONT. Skipped when ffplay or ffmpeg is missing.
import * as assert from "assert";
import { execSync, spawn } from "child_process";
import { findPlayer, getState, isPlaying, play, players, stop } from "../../player";
import { hasFfmpeg, serveAudio } from "./server";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const until = async (what: string, ok: () => boolean, ms = 15000) => {
  for (let waited = 0; !ok(); waited += 100) {
    assert.ok(waited < ms, `timed out waiting for ${what}`);
    await sleep(100);
  }
};
const ffplay = players.find((p) => p.id === "ffplay")!;

describe("real ffplay", function () {
  const command = findPlayer("ffplay");
  let servers: { close(): void }[] = [];
  before(function () {
    if (!command || !hasFfmpeg()) {
      this.skip();
    }
    process.env.SDL_AUDIODRIVER = "dummy";
  });
  afterEach(() => {
    stop();
    servers.forEach((s) => s.close());
    servers = [];
  });
  const clip = async (seconds: number) => {
    const s = await serveAudio(seconds);
    servers.push(s);
    return s.url;
  };
  const start = (url: string, events: { onEnd?: () => void; overlay?: boolean } = {}) =>
    play(command!, ffplay.args(url), { onError: (e) => assert.fail(`ffplay did not start: ${e.message}`), onEnd: events.onEnd }, events.overlay);

  it("plays a clip with our args and the state goes back to stopped when it ends by itself", async () => {
    const proc = start(await clip(2));
    assert.strictEqual(getState(), "playing");
    await until("ffplay to finish the clip", () => proc.exitCode !== null);
    assert.strictEqual(proc.exitCode, 0);
    assert.strictEqual(getState(), "stopped");
  });

  it("stop ends our ffplay and leaves another one running", async () => {
    const url = await clip(20);
    const bystander = spawn(command!, ffplay.args(url), { stdio: "ignore" });
    try {
      const ours = start(url);
      await sleep(1000);
      stop();
      await until("our ffplay to exit", () => ours.exitCode !== null || ours.signalCode !== null);
      assert.strictEqual(bystander.exitCode, null);
      assert.strictEqual(bystander.signalCode, null);
    } finally {
      bystander.kill();
    }
  });

  it("an overlay pauses the playing ffplay and it carries on afterwards", async function () {
    if (process.platform === "win32") {
      this.skip(); // no SIGSTOP there, play replaces instead (see player.test.ts)
    }
    const stat = (pid: number) => execSync(`ps -o stat= -p ${pid}`).toString().trim();
    const radio = start(await clip(20));
    await sleep(1000);
    let ended = false;
    start(await clip(2), { overlay: true, onEnd: () => (ended = true) });
    assert.ok(stat(radio.pid!).startsWith("T"), "radio should be paused");
    await until("the overlay to end", () => ended);
    assert.ok(!stat(radio.pid!).startsWith("T"), "radio should run again");
    assert.ok(isPlaying());
  });

  it("an address nobody serves ends quickly instead of hanging", async () => {
    const proc = start("http://127.0.0.1:1/none.mp3");
    await until("ffplay to give up", () => proc.exitCode !== null);
    assert.strictEqual(getState(), "stopped");
  });
});
