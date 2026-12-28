import * as http from "http";
import * as https from "https";

/**
 * True if the URL answers with audio, or with a redirect (VLC follows it).
 * Fetches only the first byte. Never rejects: errors and timeouts give false.
 */
export function servesAudio(url: string, timeoutMs = 5000): Promise<boolean> {
  return new Promise((resolve) => {
    const client = (url.startsWith("http:") ? http : https) as unknown as typeof https;
    const req = client.get(url, { headers: { range: "bytes=0-0" } }, (res) => {
      res.destroy(); // headers are enough; do not download the body if the server ignores Range
      const status = res.statusCode ?? 0;
      const type = String(res.headers["content-type"] ?? "");
      resolve((status >= 300 && status < 400) || ((status === 200 || status === 206) && type.startsWith("audio/")));
    });
    req.setTimeout(timeoutMs, () => {
      req.destroy();
      resolve(false);
    });
    req.on("error", () => resolve(false));
  });
}

/** The first URL that serves audio, or undefined if none does. */
export async function firstPlayable(urls: string[], check: (url: string) => Promise<boolean> = servesAudio): Promise<string | undefined> {
  for (const url of urls) {
    if (await check(url)) {
      return url;
    }
  }
  return undefined;
}
