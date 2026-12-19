import { spawn, ChildProcess } from "child_process";
import { existsSync } from "fs";
import * as path from "path";

// The one player process this extension started. We only ever kill this one.
let child: ChildProcess | undefined;
// What was playing when a verse took over (see play's `overlay`): paused with SIGSTOP, resumed when the verse ends.
let suspended: ChildProcess | undefined;
// Called once when the current `child` ends, however it ends (finished, stopped or replaced).
let childEnded: (() => void) | undefined;

export interface PlayerEvents {
  onError(err: Error): void; // could not start (e.g. player not installed)
  onExit?(): void; // stopped by itself (e.g. surah finished), not via stop()
  onEnd?(): void; // this process is over for any reason: finished, stopped or replaced
  log?(msg: string): void;
}

export type PlayState = "stopped" | "playing";

// The single source of truth for "is something playing". The status bar renders from it.
let state: PlayState = "stopped";
const listeners = new Set<(state: PlayState) => void>();

export function getState(): PlayState {
  return state;
}

/** Calls fn on every state change. Returns a function that unsubscribes. */
export function onStateChange(fn: (state: PlayState) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function setState(next: PlayState) {
  if (next !== state) {
    state = next;
    listeners.forEach((fn) => fn(next));
  }
}

type PerOs = { win32?: string[]; darwin?: string[]; linux?: string[] };

/**
 * Supported players, in the order "auto" tries them. To add one: add an entry here, its id to the
 * "quranradio.player" enum in package.json, and a line to the README.
 */
export const players: {
  id: string;
  name: string;
  binaries: { win32: string; other: string }; // looked up on PATH
  knownPaths: PerOs; // usual install locations, checked before PATH
  args: (url: string) => string[];
}[] = [
  {
    id: "vlc",
    name: "VLC",
    binaries: { win32: "vlc.exe", other: "vlc" },
    knownPaths: {
      win32: ["C:\\Program Files\\VideoLAN\\VLC\\vlc.exe", "C:\\Program Files (x86)\\VideoLAN\\VLC\\vlc.exe"],
      darwin: ["/Applications/VLC.app/Contents/MacOS/VLC"],
      linux: ["/snap/bin/vlc", "/usr/bin/vlc"],
    },
    args: (url) => [url, "--intf", "dummy", "--play-and-exit"],
  },
  {
    id: "mpv",
    name: "mpv",
    binaries: { win32: "mpv.exe", other: "mpv" },
    knownPaths: {
      darwin: ["/opt/homebrew/bin/mpv", "/usr/local/bin/mpv"],
      linux: ["/usr/bin/mpv", "/snap/bin/mpv"],
    },
    args: (url) => ["--no-video", "--no-terminal", url],
  },
  {
    id: "ffplay",
    name: "ffplay",
    binaries: { win32: "ffplay.exe", other: "ffplay" },
    knownPaths: {
      darwin: ["/opt/homebrew/bin/ffplay", "/usr/local/bin/ffplay"],
      linux: ["/usr/bin/ffplay"],
    },
    args: (url) => ["-nodisp", "-autoexit", "-loglevel", "quiet", url],
  },
  {
    id: "mpg123",
    name: "mpg123",
    binaries: { win32: "mpg123.exe", other: "mpg123" },
    knownPaths: {
      darwin: ["/opt/homebrew/bin/mpg123", "/usr/local/bin/mpg123"],
      linux: ["/usr/bin/mpg123"],
    },
    args: (url) => ["-q", url],
  },
];

export type PlayerDef = (typeof players)[number];

const byId = (id: string) => players.find((p) => p.id === id);
const binaryName = (p: PlayerDef, platform: NodeJS.Platform) => (platform === "win32" ? p.binaries.win32 : p.binaries.other);

/**
 * Where a player is installed: the first existing known path for this OS, else the first PATH
 * directory holding its binary, else undefined. The binary name already ends in ".exe" on Windows,
 * so PATHEXT is not needed.
 */
export function findPlayer(
  id: string,
  platform: NodeJS.Platform = process.platform,
  exists: (p: string) => boolean = existsSync,
  pathEnv: string | undefined = process.env.PATH
): string | undefined {
  const player = byId(id);
  if (!player) {
    return undefined;
  }
  const win = platform === "win32";
  const known = player.knownPaths[platform as keyof PerOs] ?? [];
  const onPath = (pathEnv ?? "")
    .split(win ? ";" : ":")
    .filter((d) => d)
    .map((d) => (win ? path.win32 : path.posix).join(d, binaryName(player, platform)));
  return [...known, ...onPath].find((p) => exists(p));
}

/** The player whose binary name matches the path's file name (ignoring case and ".exe"), else VLC. */
function playerForPath(p: string): PlayerDef {
  const name = path.win32.basename(p).toLowerCase().replace(/\.exe$/, "");
  return players.find((x) => x.binaries.other === name) ?? players[0];
}

export interface PlayerSettings {
  player: string; // "auto" or a player id
  playerPath?: string;
  vlcPath?: string; // the older "vlc_path" setting
}

/**
 * Picks the player and the command that starts it, or undefined when "auto" finds none installed.
 * A named player that isn't found still gets its bare binary name, so the spawn error names it.
 */
export function resolvePlayer(
  s: PlayerSettings,
  find: (id: string) => string | undefined = findPlayer
): { player: PlayerDef; command: string } | undefined {
  const vlc = players[0];
  if (s.player === "auto") {
    if (s.playerPath) {
      return { player: playerForPath(s.playerPath), command: s.playerPath };
    }
    if (s.vlcPath) {
      return { player: vlc, command: s.vlcPath }; // a user with vlc_path stays on VLC
    }
    for (const player of players) {
      const command = find(player.id);
      if (command) {
        return { player, command };
      }
    }
    return undefined;
  }
  const player = byId(s.player) ?? vlc;
  const command = s.playerPath || (player === vlc ? s.vlcPath : "") || find(player.id) || binaryName(player, process.platform);
  return { player, command };
}

/** Pauses what is playing so something short can play over it. False if nothing plays or the OS refuses (Windows, confined snap VLC). */
export function suspend(): boolean {
  if (!child || suspended || process.platform === "win32") {
    return false;
  }
  try {
    process.kill(child.pid as number, "SIGSTOP");
  } catch {
    return false;
  }
  suspended = child;
  child = undefined;
  return true;
}

/** Continues the paused player, if any. Returns whether one was resumed. */
export function resume(): boolean {
  const proc = suspended;
  suspended = undefined;
  if (!proc) {
    return false;
  }
  try {
    process.kill(proc.pid as number, "SIGCONT");
  } catch {
    // it died while paused
    setState("stopped");
    return false;
  }
  child = proc;
  setState("playing");
  return true;
}

export function isSuspended(): boolean {
  return suspended !== undefined;
}

/** Command that asks systemd to send a signal for us, for when the system refuses ours (snap VLC under AppArmor). */
export function fallbackKillCommand(pid: number, signal: "TERM" | "CONT"): { command: string; args: string[] } {
  if (!Number.isInteger(pid) || pid <= 0) {
    throw new Error(`invalid pid: ${pid}`);
  }
  return { command: "systemd-run", args: ["--user", "--quiet", "--collect", "kill", `-${signal}`, String(pid)] };
}

/** Sends a signal to a process we started. Never throws. On Linux, an EACCES refusal is retried through systemd-run. */
function signalProcess(proc: ChildProcess, signal: "SIGTERM" | "SIGCONT") {
  const pid = proc.pid as number;
  try {
    process.kill(pid, signal);
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code !== "EACCES" || process.platform !== "linux") {
      return; // already gone, or nothing more we can do
    }
    try {
      const { command, args } = fallbackKillCommand(pid, signal === "SIGTERM" ? "TERM" : "CONT");
      const helper = spawn(command, args, { stdio: "ignore" });
      helper.on("error", () => undefined); // systemd-run missing: give up quietly
      helper.unref();
    } catch {
      // give up quietly
    }
  }
}

function endChild() {
  const proc = child;
  const ended = childEnded;
  child = undefined;
  childEnded = undefined;
  if (proc) {
    signalProcess(proc, "SIGTERM");
  }
  ended?.();
}

/**
 * Runs a player command, replacing whatever this extension was already playing.
 * With `overlay`, what was playing is paused instead (see suspend) and resumes when this one ends.
 * No shell is involved, so the path and URL are never interpreted as commands.
 */
export function play(command: string, args: string[], events: PlayerEvents, overlay = false): ChildProcess {
  if (overlay && (suspended || suspend())) {
    endChild(); // an earlier overlay, if any
  } else {
    stop();
  }
  setState("playing"); // before spawn, so the button flips as the player starts
  const proc = spawn(command, args, { stdio: "ignore", windowsHide: true });
  child = proc;
  childEnded = events.onEnd;
  // events from a replaced or stopped process are ignored
  const over = () => {
    child = undefined;
    childEnded = undefined;
    events.onEnd?.();
    if (!resume()) {
      setState("stopped");
    }
  };
  proc.on("error", (err) => {
    events.log?.(`player error: ${err.message}`);
    if (child === proc) {
      over();
      events.onError(err);
    }
  });
  proc.on("exit", (code, signal) => {
    events.log?.(`player exit (code ${code}, signal ${signal})`);
    if (child === proc) {
      over();
      events.onExit?.();
    }
  });
  return proc;
}

/** Stops the player process this extension started, if any, and one it had paused. */
export function stop(): void {
  const paused = suspended;
  suspended = undefined;
  endChild();
  setState("stopped");
  if (paused) {
    signalProcess(paused, "SIGCONT");
    signalProcess(paused, "SIGTERM");
  }
}

export function isPlaying(): boolean {
  return child !== undefined;
}
