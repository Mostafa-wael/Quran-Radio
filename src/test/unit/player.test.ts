import * as assert from "assert";
import { spawn, ChildProcess } from "child_process";
import { once } from "events";
import * as path from "path";
import { defaultVlcPath, play, stop, isPlaying, getState, onStateChange, PlayState } from "../../player";

const sleeper = path.join(__dirname, "fixtures", "sleeper.js");
const finishes = path.join(__dirname, "fixtures", "finishes.js");
const node = process.execPath; // a real executable that accepts "<script> <args...>" like vlc accepts "<url> <args...>"
const noop = { onError: () => undefined, onExit: () => undefined };

describe("defaultVlcPath", () => {
  const only = (p: string) => (q: string) => q === p;
  const none = () => false;

  it("macOS is not treated as Windows (darwin contains 'win')", () => {
    assert.strictEqual(defaultVlcPath("darwin", only("/Applications/VLC.app/Contents/MacOS/VLC")), "/Applications/VLC.app/Contents/MacOS/VLC");
    assert.ok(!defaultVlcPath("darwin", () => true).endsWith(".exe"));
  });
  it("Windows finds 64-bit and 32-bit installs", () => {
    assert.strictEqual(defaultVlcPath("win32", only("C:\\Program Files\\VideoLAN\\VLC\\vlc.exe")), "C:\\Program Files\\VideoLAN\\VLC\\vlc.exe");
    assert.strictEqual(defaultVlcPath("win32", only("C:\\Program Files (x86)\\VideoLAN\\VLC\\vlc.exe")), "C:\\Program Files (x86)\\VideoLAN\\VLC\\vlc.exe");
  });
  it("Linux keeps snap first (old default), then apt", () => {
    assert.strictEqual(defaultVlcPath("linux", () => true), "/snap/bin/vlc");
    assert.strictEqual(defaultVlcPath("linux", only("/usr/bin/vlc")), "/usr/bin/vlc");
  });
  it("falls back to vlc on PATH", () => {
    for (const p of ["linux", "darwin", "win32"] as const) {
      assert.strictEqual(defaultVlcPath(p, none), "vlc");
    }
  });
});

describe("player", () => {
  let bystander: ChildProcess | undefined;
  afterEach(() => { stop(); bystander?.kill(); });

  it("stop kills only the process it started, not the user's other VLC", async () => {
    bystander = spawn(node, [sleeper], { stdio: "ignore" });
    const proc = play(node, sleeper, noop);
    assert.ok(isPlaying());
    stop();
    await once(proc, "exit");
    assert.ok(!isPlaying());
    assert.strictEqual(bystander.exitCode, null, "bystander process was killed");
  });

  it("a missing binary reports an error instead of throwing", async () => {
    const err = await new Promise<Error>((resolve) => {
      play(path.join(__dirname, "no-such-vlc"), "https://example.invalid", { onError: resolve, onExit: () => undefined });
    });
    assert.match(String((err as NodeJS.ErrnoException).code), /ENOENT/);
    assert.ok(!isPlaying());
  });

  it("calls onExit when playback ends by itself (surah finished)", async () => {
    await new Promise<void>((resolve) => play(node, finishes, { onError: () => undefined, onExit: resolve }));
    assert.ok(!isPlaying());
  });

  it("playing again replaces the old process without firing its onExit", async () => {
    let firstExited = false;
    const first = play(node, sleeper, { onError: () => undefined, onExit: () => { firstExited = true; } });
    play(node, sleeper, noop);
    await once(first, "exit");
    assert.ok(isPlaying());
    assert.ok(!firstExited);
  });
});

describe("player state", () => {
  let seen: PlayState[];
  let unsubscribe: () => void;
  beforeEach(() => {
    stop();
    seen = [];
    unsubscribe = onStateChange((s) => seen.push(s));
  });
  afterEach(() => { unsubscribe(); stop(); });

  it("is playing after play and stopped after stop, notifying each change", () => {
    assert.strictEqual(getState(), "stopped");
    play(node, sleeper, noop);
    assert.strictEqual(getState(), "playing");
    stop();
    assert.strictEqual(getState(), "stopped");
    assert.deepStrictEqual(seen, ["playing", "stopped"]);
  });

  it("goes stopped when the process exits by itself", async () => {
    await new Promise<void>((resolve) => play(node, finishes, { onError: () => undefined, onExit: resolve }));
    assert.strictEqual(getState(), "stopped");
    assert.deepStrictEqual(seen, ["playing", "stopped"]);
  });

  it("goes stopped on a spawn error", async () => {
    await new Promise<Error>((resolve) => play(path.join(__dirname, "no-such-vlc"), "x", { onError: resolve }));
    assert.strictEqual(getState(), "stopped");
    assert.deepStrictEqual(seen, ["playing", "stopped"]);
  });

  it("ignores exit events from a replaced process", async () => {
    const first = play(node, sleeper, noop);
    play(node, sleeper, noop);
    await once(first, "exit");
    assert.strictEqual(getState(), "playing");
    assert.deepStrictEqual(seen, ["playing", "stopped", "playing"]); // replacing stops, then plays
  });

  it("stops notifying after unsubscribe", () => {
    unsubscribe();
    play(node, sleeper, noop);
    assert.deepStrictEqual(seen, []);
  });

  it("logs the VLC exit", async () => {
    const lines: string[] = [];
    await new Promise<void>((resolve) => play(node, finishes, { onError: () => undefined, onExit: resolve, log: (m) => lines.push(m) }));
    assert.deepStrictEqual(lines, ["VLC exit (code 0, signal null)"]);
  });
});
