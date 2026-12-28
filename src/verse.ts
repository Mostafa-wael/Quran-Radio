import * as fs from "fs";
import { ayahCounts, surahs, surahsArabic } from "./catalog";

export const totalAyat = 6236;

/** Minutes between verses from the raw setting value: 0 is off, anything unset or invalid means the default of 60, and anything between 0 and 1 counts as 1. */
export function verseMinutes(v: unknown): number {
  if (typeof v !== "number" || !(v >= 0)) {
    return 60;
  }
  return v > 0 && v < 1 ? 1 : v;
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

/** Global ayah number (1..6236) of ayah `ayah` in surah `surah`: the inverse of locate. Throws RangeError out of range. */
export function ayahNumber(surah: number, ayah: number): number {
  if (!Number.isInteger(surah) || !Number.isInteger(ayah) || surah < 1 || surah > ayahCounts.length || ayah < 1 || ayah > ayahCounts[surah - 1]) {
    throw new RangeError(`no ayah ${surah}:${ayah}`);
  }
  return ayahCounts.slice(0, surah - 1).reduce((a, b) => a + b, 0) + ayah;
}

const descriptionLength = 60;

/** The picker items for the ayat of a surah: label is the ayah number, description the start of its text (cut with an ellipsis), empty when the texts are unavailable. */
export function ayahChoices(surah: number, verses: string[] | undefined): { ayah: number; label: string; description: string }[] {
  return Array.from({ length: ayahCounts[surah - 1] }, (_, i) => {
    const text = verses?.[ayahNumber(surah, i + 1) - 1] ?? "";
    return { ayah: i + 1, label: String(i + 1), description: text.length > descriptionLength ? `${text.slice(0, descriptionLength)}\u2026` : text };
  });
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

/** ﴾text﴿ (البقرة 2:255) for Arabic (same bracket order as the reminder), or text (Al-Baqarah 2:255) for English. */
export function formatVerse(n: number, text: string, language: "arabic" | "english" = "arabic"): string {
  const { surah, ayah } = locate(n);
  const ref = `(${(language === "arabic" ? surahsArabic : surahs)[surah - 1]} ${surah}:${ayah})`;
  return language === "arabic" ? `﴾${text}﴿ ${ref}` : `${text} ${ref}`;
}

/** Saved khatma position: the raw setting if it is an integer in 1..6236, else 1. */
export function khatmaPosition(raw: unknown): number {
  return typeof raw === "number" && Number.isInteger(raw) && raw >= 1 && raw <= totalAyat ? raw : 1;
}

/** Next or previous ayah, wrapping at both ends: 6236 to 1 going forward, 1 to 6236 going back. `wrapped` is true when it wrapped. */
export function stepAyah(n: number, delta: 1 | -1): { n: number; wrapped: boolean } {
  if (delta === 1) {
    return n >= totalAyat ? { n: 1, wrapped: true } : { n: n + 1, wrapped: false };
  }
  return n <= 1 ? { n: totalAyat, wrapped: true } : { n: n - 1, wrapped: false };
}

/** True for ayah 1 of every surah except Al-Fatihah (where it is the ayah) and At-Tawbah (which has none). */
export function needsBasmalah(n: number): boolean {
  const { surah, ayah } = locate(n);
  return ayah === 1 && surah !== 1 && surah !== 9;
}

/** The khatma ayah as formatVerse, preceded by the Basmalah (wrapped the same way, no reference) when it opens a surah. */
export function formatKhatma(n: number, verses: string[], language: "arabic" | "english"): string {
  const text = formatVerse(n, verses[n - 1], language);
  if (!needsBasmalah(n)) {
    return text;
  }
  return `${language === "arabic" ? `﴾${verses[0]}﴿` : verses[0]} ${text}`;
}

export const icons = { read: "✓", previous: "◀", next: "▶", listen: "🔊", jump: "⤴", another: "↻", khatma: "📖" };

/** Buttons of the random notification, always in this order. */
export function randomButtons(): string[] {
  return [icons.another, icons.listen, icons.khatma];
}

/** True when any hint (app name, URI scheme, install path) names Cursor, which draws notification buttons mirrored. Some Cursor builds call themselves "Grok Build". */
export function isMirroredHost(...hints: (string | undefined)[]): boolean {
  return hints.some((h) => /cursor|grok build/i.test(h ?? ""));
}

/**
 * Buttons in the order to pass to showInformationMessage. The first one is always the blue primary button, and a mirrored host
 * (Cursor) draws the first on the right. So there the first button stays first, which keeps the tick blue, and the rest are
 * reversed, which keeps them reading in the listed order. The first button therefore sits at the far right. Returns a copy.
 */
export function buttonsForHost(buttons: string[], ...hints: (string | undefined)[]): string[] {
  const [first, ...rest] = buttons;
  return isMirroredHost(...hints) && buttons.length > 0 ? [first, ...rest.reverse()] : buttons.slice();
}

/** Text of the popup that explains khatma mode, shown before switching to it. */
export function khatmaIntro(minutes: number): string {
  const every = minutes === 1 ? "1 minute" : `${minutes} minutes`;
  const timing = minutes > 0
    ? `You get one ayah every ${every}. `
    : 'You get one ayah whenever you run "Quran Radio: Show a verse", or set "Verse Interval" above 0 for timed verses. ';
  return "Khatma means reading the whole Quran through. "
    + "Verses come in order from Al-Fatiha instead of at random. "
    + timing
    + "The Basmalah is shown at the start of each surah. "
    + "The buttons let you mark an ayah as read, go back or forward, listen, or jump to any surah and ayah. "
    + "Your place is saved. "
    + "To go back, change \"Verse Mode\" to random in the Quran Radio settings.";
}

/** Buttons of the khatma notification, always in this order. Previous and next are shown on every ayah and wrap around the Quran. Closing the notification with its X keeps the position. */
export function khatmaButtons(): string[] {
  return [icons.read, icons.previous, icons.next, icons.listen, icons.jump];
}
