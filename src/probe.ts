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
      res.resume(); // drain so the socket is released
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

/**
 * The first URL that serves audio. The last URL is returned without a check, so a single URL
 * (live radios) costs no request, and if every source is down VLC reports the error.
 */
export async function firstPlayable(urls: string[], check: (url: string) => Promise<boolean> = servesAudio): Promise<string> {
  for (const url of urls.slice(0, -1)) {
    if (await check(url)) {
      return url;
    }
  }
  return urls[urls.length - 1];
}
