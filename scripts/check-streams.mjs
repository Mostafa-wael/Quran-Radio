#!/usr/bin/env node
// Checks that every station in the catalog still serves audio. Run after `npm run compile`.
// Used weekly by .github/workflows/stream-check.yml.
import { createRequire } from "node:module";

const { stations } = createRequire(import.meta.url)("../out/catalog.js");

/** "ok", or why the URL failed. Two attempts, 15 s each. */
async function check(url) {
  let reason = "";
  for (let attempt = 1; attempt <= 2; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    try {
      const res = await fetch(url, { headers: { Range: "bytes=0-1023" }, signal: ctrl.signal });
      const type = res.headers.get("content-type") ?? "";
      ctrl.abort(); // live radios never end; only the headers matter
      if ((res.status === 200 || res.status === 206) && type.startsWith("audio/")) {
        return "ok";
      }
      reason = `HTTP ${res.status} ${type}`;
    } catch (err) {
      reason = err.name === "AbortError" ? "timeout" : err.message;
    } finally {
      clearTimeout(timer);
    }
  }
  return reason;
}

const urls = stations.flatMap((s) => (s.live ? [[s.name, s.url(1)]] : [[s.name, s.url(1)], [s.name, s.url(114)]]));
const results = await Promise.all(urls.map(async ([name, url]) => ({ name, url, result: await check(url) })));
for (const r of results) {
  console.log(r.result === "ok" ? `ok    ${r.name}  ${r.url}` : `DEAD  ${r.name}  ${r.url}  (${r.result})`);
}
const dead = results.filter((r) => r.result !== "ok");
if (dead.length) {
  console.error(`\n${dead.length} of ${results.length} stream URLs failed.`);
  process.exit(1);
}
console.log(`\nAll ${results.length} stream URLs serve audio.`);
