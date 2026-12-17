import { spawn, ChildProcess } from "child_process";
import { existsSync } from "fs";

// The one VLC process this extension started. We only ever kill this one.
let child: ChildProcess | undefined;

export interface PlayerEvents {
  onError(err: Error): void; // could not start (e.g. VLC not installed)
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

/**
 * Default VLC location per OS, first existing candidate wins, else "vlc" from PATH.
 */
export function defaultVlcPath(platform: NodeJS.Platform = process.platform, exists: (p: string) => boolean = existsSync): string {
  const candidates =
    platform === "win32" ? ["C:\\Program Files\\VideoLAN\\VLC\\vlc.exe", "C:\\Program Files (x86)\\VideoLAN\\VLC\\vlc.exe"]
    : platform === "darwin" ? ["/Applications/VLC.app/Contents/MacOS/VLC"]
    : ["/snap/bin/vlc", "/usr/bin/vlc"];
  return candidates.find((p) => exists(p)) ?? "vlc";
}

/**
 * Plays a URL with VLC, replacing whatever this extension was already playing.
 * No shell is involved, so the path and URL are never interpreted as commands.
 */
export function play(vlcPath: string, url: string, events: PlayerEvents): ChildProcess {
  stop();
  setState("playing"); // before spawn, so the button flips as VLC starts
  const proc = spawn(vlcPath, [url, "--intf", "dummy", "--play-and-exit"], { stdio: "ignore", windowsHide: true });
  child = proc;
  // events from a replaced or stopped process are ignored
  proc.on("error", (err) => {
    events.log?.(`VLC error: ${err.message}`);
    if (child === proc) {
      child = undefined;
      setState("stopped");
      events.onError(err);
    }
  });
  proc.on("exit", (code, signal) => {
    events.log?.(`VLC exit (code ${code}, signal ${signal})`);
    if (child === proc) {
      child = undefined;
      setState("stopped");
      events.onExit?.();
    }
  });
  return proc;
}

/** Stops the VLC process this extension started, if any. */
export function stop(): void {
  const proc = child;
  child = undefined;
  setState("stopped");
  proc?.kill();
}

export function isPlaying(): boolean {
  return child !== undefined;
}
