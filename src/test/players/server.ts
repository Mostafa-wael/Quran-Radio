/* eslint-disable @typescript-eslint/naming-convention -- HTTP header names */
import { spawnSync } from "child_process";
import { createReadStream, existsSync, mkdtempSync, statSync } from "fs";
import * as http from "http";
import { tmpdir } from "os";
import * as path from "path";

/** True when ffmpeg can generate test audio. */
export const hasFfmpeg = () => spawnSync("ffmpeg", ["-version"], { stdio: "ignore" }).status === 0;

const dir = mkdtempSync(path.join(tmpdir(), "quranradio-audio-"));

/** Serves a generated `seconds`-long mp3 on localhost, with Range support like the real CDN. No internet, no audio device needed. */
export function serveAudio(seconds: number): Promise<{ url: string; close(): void }> {
  const file = path.join(dir, `tone-${seconds}.mp3`);
  if (!existsSync(file)) {
    const made = spawnSync("ffmpeg", ["-loglevel", "error", "-f", "lavfi", "-i", `sine=frequency=440:duration=${seconds}`, file]);
    if (made.status !== 0) {
      throw new Error(`ffmpeg failed: ${made.stderr}`);
    }
  }
  const size = statSync(file).size;
  const server = http.createServer((req, res) => {
    const range = /bytes=(\d+)-(\d*)/.exec(req.headers.range ?? "");
    const start = range ? Number(range[1]) : 0;
    const end = range && range[2] ? Number(range[2]) : size - 1;
    const head = { "content-type": "audio/mpeg", "accept-ranges": "bytes", "content-length": end - start + 1 };
    res.writeHead(range ? 206 : 200, range ? { ...head, "content-range": `bytes ${start}-${end}/${size}` } : head);
    createReadStream(file, { start, end }).pipe(res);
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address() as { port: number };
      resolve({ url: `http://127.0.0.1:${port}/tone.mp3`, close: () => server.close() });
    });
  });
}
