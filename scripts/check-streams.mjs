#!/usr/bin/env node
// Checks that every station still serves audio, from its main source or its mp3quran.net fallback.
// Run after `npm run compile`. Used weekly by .github/workflows/stream-check.yml.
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

const items = stations.flatMap((s) =>
  s.kind === "live"
    ? [{ label: s.name, urls: [s.url] }]
    : [1, 114].map((n) => ({
        label: `${s.name} (surah ${n})`,
        urls: s.fallbackUrl ? [s.url(n), s.fallbackUrl(n)] : [s.url(n)],
      })),
);
const results = await Promise.all(items.map(async (it) => ({ ...it, results: await Promise.all(it.urls.map(check)) })));

let dead = 0;
for (const r of results) {
  if (r.results[0] === "ok") {
    console.log(`ok        ${r.label}`);
  } else if (r.results.includes("ok")) {
    console.log(`fallback  ${r.label}  main source down: ${r.urls[0]} (${r.results[0]})`);
    if (process.env.GITHUB_ACTIONS) {
      console.log(`::warning::${r.label}: main source down (${r.results[0]}), mp3quran.net fallback works`);
    }
  } else {
    dead++;
    console.log(`DEAD      ${r.label}  ${r.urls.map((u, i) => `${u} (${r.results[i]})`).join("  ")}`);
  }
}
if (dead) {
  console.error(`\n${dead} of ${results.length} station checks have no working source.`);
  process.exit(1);
}
console.log(`\nAll ${results.length} station checks have a working source.`);
