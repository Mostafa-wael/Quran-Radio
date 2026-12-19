import * as fs from "fs";
import { ayahCounts, surahs } from "./catalog";

export const totalAyat = 6236;

/** Minutes between verses from the raw setting value: 0 is off, anything unset or invalid means the default of 60. */
export function verseMinutes(v: unknown): number {
  return typeof v === "number" && v >= 0 ? v : 60;
}

/** A random global ayah number, 1..6236. */
export function randomAyahNumber(rand: () => number = Math.random): number {
  return Math.floor(rand() * totalAyat) + 1;
}

/** Surah and ayah of a global ayah number (1..6236). */
export function locate(n: number): { surah: number; ayah: number } {
  let left = n;
  for (let i = 0; i < ayahCounts.length; i++) {
    if (left <= ayahCounts[i]) {
      return { surah: i + 1, ayah: left };
    }
    left -= ayahCounts[i];
  }
  throw new RangeError(`no ayah ${n}`);
}

const cache = new Map<string, string[]>();

/** The 6236 texts in a data file (cached), or undefined if it is missing or corrupt. Never throws. */
export function loadVerses(file: string, log: (msg: string) => void = () => undefined): string[] | undefined {
  const cached = cache.get(file);
  if (cached) {
    return cached;
  }
  try {
    const data: unknown = JSON.parse(fs.readFileSync(file, "utf8"));
    if (!Array.isArray(data) || data.length !== totalAyat || data.some((t) => typeof t !== "string" || t === "")) {
      throw new Error(`expected ${totalAyat} non-empty strings`);
    }
    cache.set(file, data);
    return data;
  } catch (err) {
    log(`could not load ${file}: ${err instanceof Error ? err.message : String(err)}`);
    return undefined;
  }
}

/** ﴾text﴿ (Al-Baqarah 2:255) for Arabic (same bracket order as the reminder), or text (Al-Baqarah 2:255) for English. */
export function formatVerse(n: number, text: string, language: "arabic" | "english" = "arabic"): string {
  const { surah, ayah } = locate(n);
  const ref = `(${surahs[surah - 1]} ${surah}:${ayah})`;
  return language === "arabic" ? `﴾${text}﴿ ${ref}` : `${text} ${ref}`;
}
