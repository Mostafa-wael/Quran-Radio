#!/usr/bin/env node
// Downloads the bundled Quran data from alquran.cloud and writes data/<edition>.json, a JSON array of 6236 strings in
// mushaf order (index i is ayah i + 1). Run by hand after `npm run compile`, then commit the output. Not part of the build.
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";

const { ayahCounts } = createRequire(import.meta.url)("../out/catalog.js");
const editions = ["quran-uthmani", "en.sahih"];
const total = ayahCounts.reduce((a, b) => a + b, 0);

async function fetchEdition(edition) {
  const res = await fetch(`https://api.alquran.cloud/v1/quran/${edition}`, { signal: AbortSignal.timeout(60000) });
  if (!res.ok) {
    throw new Error(`${edition}: HTTP ${res.status}`);
  }
  const { surahs } = (await res.json()).data;
  if (surahs.length !== ayahCounts.length) {
    throw new Error(`${edition}: ${surahs.length} surahs, expected ${ayahCounts.length}`);
  }
  surahs.forEach((s, i) => {
    if (s.ayahs.length !== ayahCounts[i]) {
      throw new Error(`${edition}: surah ${i + 1} has ${s.ayahs.length} ayat, expected ${ayahCounts[i]}`);
    }
  });
  const texts = surahs.flatMap((s) => s.ayahs.map((a) => String(a.text).replace(/^﻿/, "")));
  // The Arabic edition glues the basmalah onto the first ayah of every surah except 1 and 9; drop it so each entry is one ayah.
  // Al-Tin and Al-Qadr spell it with a shadda after the first letter, so match both spellings.
  const basmalahs = [texts[0], texts[0][0] + "\u0651" + texts[0].slice(1)];
  let n = 0;
  surahs.forEach((s, i) => {
    const match = basmalahs.find((b) => texts[n].startsWith(b + " "));
    if (i > 0 && match) {
      texts[n] = texts[n].slice(match.length + 1);
    }
    n += s.ayahs.length;
  });
  n = 0;
  surahs.forEach((s, i) => {
    if (i > 0 && basmalahs.some((b) => texts[n].startsWith(b))) {
      throw new Error(`${edition}: surah ${i + 1} still starts with the basmalah`);
    }
    n += s.ayahs.length;
  });
  if (texts.length !== total || texts.some((t) => typeof t !== "string" || t.trim() === "")) {
    throw new Error(`${edition}: expected ${total} non-empty strings`);
  }
  return texts;
}

mkdirSync(new URL("../data/", import.meta.url), { recursive: true });
for (const edition of editions) {
  const texts = await fetchEdition(edition);
  writeFileSync(new URL(`../data/${edition}.json`, import.meta.url), JSON.stringify(texts) + "\n");
  console.log(`${edition}: ${texts.length} ayat`);
}
