import { spawn, ChildProcess } from "child_process";
import { existsSync } from "fs";

// The one VLC process this extension started. We only ever kill this one.
let child: ChildProcess | undefined;

export interface PlayerEvents {
  onError(err: Error): void; // could not start (e.g. VLC not installed)
  onExit(): void; // stopped by itself (e.g. surah finished), not via stop()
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
  const proc = spawn(vlcPath, [url, "--intf", "dummy", "--play-and-exit"], { stdio: "ignore", windowsHide: true });
  child = proc;
  // events from a replaced or stopped process are ignored
  proc.on("error", (err) => {
    if (child === proc) {
      child = undefined;
      events.onError(err);
    }
  });
  proc.on("exit", () => {
    if (child === proc) {
      child = undefined;
      events.onExit();
    }
  });
  return proc;
}

/** Stops the VLC process this extension started, if any. */
export function stop(): void {
  const proc = child;
  child = undefined;
  proc?.kill();
}

export function isPlaying(): boolean {
  return child !== undefined;
}
