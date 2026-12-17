import { spawn, ChildProcess } from "child_process";
import { existsSync } from "fs";
import * as path from "path";

// The one player process this extension started. We only ever kill this one.
let child: ChildProcess | undefined;

export interface PlayerEvents {
  onError(err: Error): void; // could not start (e.g. player not installed)
  onExit?(): void; // stopped by itself (e.g. surah finished), not via stop()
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

/**
 * Runs a player command, replacing whatever this extension was already playing.
 * No shell is involved, so the path and URL are never interpreted as commands.
 */
export function play(command: string, args: string[], events: PlayerEvents): ChildProcess {
  stop();
  setState("playing"); // before spawn, so the button flips as the player starts
  const proc = spawn(command, args, { stdio: "ignore", windowsHide: true });
  child = proc;
  // events from a replaced or stopped process are ignored
  proc.on("error", (err) => {
    events.log?.(`player error: ${err.message}`);
    if (child === proc) {
      child = undefined;
      setState("stopped");
      events.onError(err);
    }
  });
  proc.on("exit", (code, signal) => {
    events.log?.(`player exit (code ${code}, signal ${signal})`);
    if (child === proc) {
      child = undefined;
      setState("stopped");
      events.onExit?.();
    }
  });
  return proc;
}

/** Stops the player process this extension started, if any. */
export function stop(): void {
  const proc = child;
  child = undefined;
  setState("stopped");
  proc?.kill();
}

export function isPlaying(): boolean {
  return child !== undefined;
}
