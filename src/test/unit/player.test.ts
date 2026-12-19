import * as assert from "assert";
import { spawn, execSync, ChildProcess } from "child_process";
import { once } from "events";
import * as path from "path";
import { fallbackKillCommand, findPlayer, resolvePlayer, players, play, stop, isPlaying, getState, onStateChange, PlayState } from "../../player";

const sleeper = path.join(__dirname, "fixtures", "sleeper.js");
const finishes = path.join(__dirname, "fixtures", "finishes.js");
const node = process.execPath; // a real executable that accepts "<script> <args...>" like vlc accepts "<url> <args...>"
const noop = { onError: () => undefined, onExit: () => undefined };

describe("findPlayer", () => {
  const only = (...ps: string[]) => (q: string) => ps.includes(q);
  const none = () => false;
  const url = "https://example.test/live";

  it("macOS is not treated as Windows (darwin contains 'win')", () => {
    assert.strictEqual(findPlayer("vlc", "darwin", only("/Applications/VLC.app/Contents/MacOS/VLC"), ""), "/Applications/VLC.app/Contents/MacOS/VLC");
    assert.ok(!findPlayer("vlc", "darwin", () => true, "")!.endsWith(".exe"));
  });
  it("Windows finds 64-bit and 32-bit VLC installs, 64-bit first", () => {
    assert.strictEqual(findPlayer("vlc", "win32", only("C:\\Program Files\\VideoLAN\\VLC\\vlc.exe"), ""), "C:\\Program Files\\VideoLAN\\VLC\\vlc.exe");
    assert.strictEqual(findPlayer("vlc", "win32", only("C:\\Program Files (x86)\\VideoLAN\\VLC\\vlc.exe"), ""), "C:\\Program Files (x86)\\VideoLAN\\VLC\\vlc.exe");
    assert.strictEqual(findPlayer("vlc", "win32", () => true, ""), "C:\\Program Files\\VideoLAN\\VLC\\vlc.exe");
  });
  it("Linux keeps snap first (old default), then apt", () => {
    assert.strictEqual(findPlayer("vlc", "linux", () => true, ""), "/snap/bin/vlc");
    assert.strictEqual(findPlayer("vlc", "linux", only("/usr/bin/vlc"), ""), "/usr/bin/vlc");
  });
  it("finds mpv, ffplay and mpg123 in their known paths per OS", () => {
    assert.strictEqual(findPlayer("mpv", "darwin", only("/opt/homebrew/bin/mpv"), ""), "/opt/homebrew/bin/mpv");
    assert.strictEqual(findPlayer("mpv", "darwin", only("/usr/local/bin/mpv"), ""), "/usr/local/bin/mpv");
    assert.strictEqual(findPlayer("mpv", "linux", () => true, ""), "/usr/bin/mpv");
    assert.strictEqual(findPlayer("mpv", "linux", only("/snap/bin/mpv"), ""), "/snap/bin/mpv");
    assert.strictEqual(findPlayer("ffplay", "darwin", only("/opt/homebrew/bin/ffplay"), ""), "/opt/homebrew/bin/ffplay");
    assert.strictEqual(findPlayer("ffplay", "darwin", only("/usr/local/bin/ffplay"), ""), "/usr/local/bin/ffplay");
    assert.strictEqual(findPlayer("ffplay", "linux", only("/usr/bin/ffplay"), ""), "/usr/bin/ffplay");
    assert.strictEqual(findPlayer("mpg123", "linux", only("/usr/bin/mpg123"), ""), "/usr/bin/mpg123");
    assert.strictEqual(findPlayer("mpg123", "darwin", only("/opt/homebrew/bin/mpg123"), ""), "/opt/homebrew/bin/mpg123");
    assert.strictEqual(findPlayer("mpg123", "darwin", only("/usr/local/bin/mpg123"), ""), "/usr/local/bin/mpg123");
    assert.strictEqual(findPlayer("mpg123", "win32", only("C:\\m\\mpg123.exe"), "C:\\m"), "C:\\m\\mpg123.exe");
  });
  it("searches PATH with ':' on Linux and macOS", () => {
    assert.strictEqual(findPlayer("mpv", "linux", only("/home/me/bin/mpv"), "/usr/sbin:/home/me/bin"), "/home/me/bin/mpv");
    assert.strictEqual(findPlayer("ffplay", "darwin", only("/opt/x/ffplay"), "/opt/x"), "/opt/x/ffplay");
  });
  it("searches PATH with ';' on Windows, using the .exe name", () => {
    assert.strictEqual(findPlayer("mpv", "win32", only("C:\\tools\\mpv\\mpv.exe"), "C:\\Windows;C:\\tools\\mpv"), "C:\\tools\\mpv\\mpv.exe");
    assert.strictEqual(findPlayer("ffplay", "win32", only("C:\\ff\\ffplay.exe"), "C:\\ff"), "C:\\ff\\ffplay.exe");
  });
  it("a known path wins over PATH", () => {
    assert.strictEqual(findPlayer("mpv", "linux", () => true, "/opt/bin"), "/usr/bin/mpv");
  });
  it("returns undefined when nothing is installed or the id is unknown", () => {
    for (const p of ["linux", "darwin", "win32"] as const) {
      for (const { id } of players) {
        assert.strictEqual(findPlayer(id, p, none, "/a:/b"), undefined);
      }
    }
    assert.strictEqual(findPlayer("vlc", "linux", none, undefined), undefined);
    assert.strictEqual(findPlayer("winamp", "linux", () => true, ""), undefined);
  });
  it("every player's args contain the URL and the expected flags", () => {
    const args = Object.fromEntries(players.map((p) => [p.id, p.args(url)]));
    assert.deepStrictEqual(args.vlc, [url, "--intf", "dummy", "--play-and-exit"]);
    assert.deepStrictEqual(args.mpv, ["--no-video", "--no-terminal", url]);
    assert.deepStrictEqual(args.ffplay, ["-nodisp", "-autoexit", "-loglevel", "quiet", url]);
    assert.deepStrictEqual(args.mpg123, ["-q", url]);
  });
});

describe("resolvePlayer", () => {
  const installed = (...ids: string[]) => (id: string) => (ids.includes(id) ? `/found/${id}` : undefined);
  const pick = (s: Parameters<typeof resolvePlayer>[0], find = installed()) => {
    const r = resolvePlayer(s, find);
    return r && { id: r.player.id, command: r.command };
  };

  it("an explicit player uses playerPath", () => {
    assert.deepStrictEqual(pick({ player: "mpv", playerPath: "/x/mpv" }, installed("mpv")), { id: "mpv", command: "/x/mpv" });
  });
  it("an explicit player is looked up when playerPath is empty", () => {
    assert.deepStrictEqual(pick({ player: "ffplay", playerPath: "" }, installed("ffplay")), { id: "ffplay", command: "/found/ffplay" });
  });
  it("an explicit player that isn't installed gets its bare name, so the spawn error names it", () => {
    const r = pick({ player: "mpv" })!;
    assert.strictEqual(r.id, "mpv");
    assert.ok(["mpv", "mpv.exe"].includes(r.command));
  });
  it("vlc_path applies only to VLC, and playerPath wins over it", () => {
    assert.deepStrictEqual(pick({ player: "vlc", vlcPath: "/old/vlc" }, installed("vlc")), { id: "vlc", command: "/old/vlc" });
    assert.deepStrictEqual(pick({ player: "vlc", vlcPath: "/old/vlc", playerPath: "/new/vlc" }), { id: "vlc", command: "/new/vlc" });
    assert.deepStrictEqual(pick({ player: "mpv", vlcPath: "/old/vlc" }, installed("mpv")), { id: "mpv", command: "/found/mpv" });
  });
  it("auto with vlc_path or a VLC-named playerPath stays on VLC, even if mpv is installed", () => {
    assert.deepStrictEqual(pick({ player: "auto", vlcPath: "/old/vlc" }, installed("mpv")), { id: "vlc", command: "/old/vlc" });
    assert.deepStrictEqual(pick({ player: "auto", playerPath: "/opt/vlc/vlc" }, installed("mpv")), { id: "vlc", command: "/opt/vlc/vlc" });
  });
  it("auto picks the player from playerPath's file name, VLC when unknown", () => {
    assert.deepStrictEqual(pick({ player: "auto", playerPath: "/usr/bin/mpv" }), { id: "mpv", command: "/usr/bin/mpv" });
    assert.deepStrictEqual(pick({ player: "auto", playerPath: "C:\\tools\\FFPLAY.EXE" }), { id: "ffplay", command: "C:\\tools\\FFPLAY.EXE" });
    assert.deepStrictEqual(pick({ player: "auto", playerPath: "/usr/bin/mpg123" }), { id: "mpg123", command: "/usr/bin/mpg123" });
    assert.deepStrictEqual(pick({ player: "auto", playerPath: "/opt/custom/myplayer" }), { id: "vlc", command: "/opt/custom/myplayer" });
    assert.deepStrictEqual(pick({ player: "auto", playerPath: "/usr/bin/mpv", vlcPath: "/old/vlc" }), { id: "mpv", command: "/usr/bin/mpv" });
  });
  it("auto picks the first installed in order vlc > mpv > ffplay > mpg123", () => {
    assert.strictEqual(pick({ player: "auto" }, installed("mpg123", "ffplay", "mpv", "vlc"))!.id, "vlc");
    assert.strictEqual(pick({ player: "auto" }, installed("mpg123", "ffplay", "mpv"))!.id, "mpv");
    assert.strictEqual(pick({ player: "auto" }, installed("mpg123", "ffplay"))!.id, "ffplay");
    assert.deepStrictEqual(pick({ player: "auto" }, installed("mpg123")), { id: "mpg123", command: "/found/mpg123" });
  });
  it("auto with nothing installed is undefined", () => {
    assert.strictEqual(resolvePlayer({ player: "auto" }, installed()), undefined);
  });
});

describe("player", () => {
  let bystander: ChildProcess | undefined;
  afterEach(() => { stop(); bystander?.kill(); });

  it("stop kills only the process it started, not the user's other VLC", async () => {
    bystander = spawn(node, [sleeper], { stdio: "ignore" });
    const proc = play(node, [sleeper], noop);
    assert.ok(isPlaying());
    stop();
    await once(proc, "exit");
    assert.ok(!isPlaying());
    assert.strictEqual(bystander.exitCode, null, "bystander process was killed");
  });

  it("a missing binary reports an error instead of throwing", async () => {
    const err = await new Promise<Error>((resolve) => {
      play(path.join(__dirname, "no-such-vlc"), ["https://example.invalid"], { onError: resolve, onExit: () => undefined });
    });
    assert.match(String((err as NodeJS.ErrnoException).code), /ENOENT/);
    assert.ok(!isPlaying());
  });

  it("calls onExit when playback ends by itself (surah finished)", async () => {
    await new Promise<void>((resolve) => play(node, [finishes], { onError: () => undefined, onExit: resolve }));
    assert.ok(!isPlaying());
  });

  it("playing again replaces the old process without firing its onExit", async () => {
    let firstExited = false;
    const first = play(node, [sleeper], { onError: () => undefined, onExit: () => { firstExited = true; } });
    play(node, [sleeper], noop);
    await once(first, "exit");
    assert.ok(isPlaying());
    assert.ok(!firstExited);
  });
});

describe("overlay (a verse over the radio)", function () {
  if (process.platform === "win32") {
    return; // SIGSTOP does not exist there, play falls back to replacing
  }
  const stat = (p: ChildProcess) => execSync(`ps -o stat= -p ${p.pid}`).toString().trim();
  afterEach(() => stop());

  it("pauses what was playing and resumes it when the overlay ends", async () => {
    const radio = play(node, [sleeper], noop);
    let ended = false;
    const overlay = play(node, [finishes], { onError: () => undefined, onEnd: () => { ended = true; } }, true);
    assert.ok(stat(radio).startsWith("T"), "radio should be paused");
    await once(overlay, "exit");
    assert.ok(ended);
    assert.ok(!stat(radio).startsWith("T"), "radio should be running again");
    assert.ok(isPlaying());
  });

  it("stop ends both the overlay and the paused radio", async () => {
    const radio = play(node, [sleeper], noop);
    const overlay = play(node, [sleeper], noop, true);
    stop();
    await Promise.all([once(radio, "exit"), once(overlay, "exit")]);
    assert.ok(!isPlaying());
  });

  it("a second overlay replaces the first and still resumes the radio", async () => {
    const radio = play(node, [sleeper], noop);
    const first = play(node, [sleeper], noop, true);
    const second = play(node, [finishes], noop, true);
    await once(first, "exit");
    await once(second, "exit");
    assert.ok(!stat(radio).startsWith("T"));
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
    play(node, [sleeper], noop);
    assert.strictEqual(getState(), "playing");
    stop();
    assert.strictEqual(getState(), "stopped");
    assert.deepStrictEqual(seen, ["playing", "stopped"]);
  });

  it("goes stopped when the process exits by itself", async () => {
    await new Promise<void>((resolve) => play(node, [finishes], { onError: () => undefined, onExit: resolve }));
    assert.strictEqual(getState(), "stopped");
    assert.deepStrictEqual(seen, ["playing", "stopped"]);
  });

  it("goes stopped on a spawn error", async () => {
    await new Promise<Error>((resolve) => play(path.join(__dirname, "no-such-vlc"), ["x"], { onError: resolve }));
    assert.strictEqual(getState(), "stopped");
    assert.deepStrictEqual(seen, ["playing", "stopped"]);
  });

  it("ignores exit events from a replaced process", async () => {
    const first = play(node, [sleeper], noop);
    play(node, [sleeper], noop);
    await once(first, "exit");
    assert.strictEqual(getState(), "playing");
    assert.deepStrictEqual(seen, ["playing", "stopped", "playing"]); // replacing stops, then plays
  });

  it("stops notifying after unsubscribe", () => {
    unsubscribe();
    play(node, [sleeper], noop);
    assert.deepStrictEqual(seen, []);
  });

  it("logs the player exit", async () => {
    const lines: string[] = [];
    await new Promise<void>((resolve) => play(node, [finishes], { onError: () => undefined, onExit: resolve, log: (m) => lines.push(m) }));
    assert.deepStrictEqual(lines, ["player exit (code 0, signal null)"]);
  });
});

describe("fallbackKillCommand", () => {
  it("asks systemd-run to send the signal, without a shell", () => {
    assert.deepStrictEqual(fallbackKillCommand(1234, "TERM"), {
      command: "systemd-run",
      args: ["--user", "--quiet", "--collect", "kill", "-TERM", "1234"],
    });
    assert.deepStrictEqual(fallbackKillCommand(7, "CONT").args.slice(-2), ["-CONT", "7"]);
  });

  it("rejects pids that are not positive integers", () => {
    for (const pid of [0, -1, 1.5, NaN, Infinity]) {
      assert.throws(() => fallbackKillCommand(pid, "TERM"));
    }
  });
});
