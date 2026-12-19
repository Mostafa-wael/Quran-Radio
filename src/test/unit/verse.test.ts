import * as assert from "assert";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { ayahCounts } from "../../catalog";
import { formatVerse, loadVerses, locate, randomAyahNumber, totalAyat, verseMinutes } from "../../verse";

const dataFile = (name: string) => path.join(__dirname, "../../../data", name);

describe("randomAyahNumber", () => {
  it("stays within 1..6236", () => {
    assert.strictEqual(randomAyahNumber(() => 0), 1);
    assert.strictEqual(randomAyahNumber(() => 0.9999), 6236);
  });
});

describe("ayah counts", () => {
  it("has 114 surahs adding up to 6236 ayat", () => {
    assert.strictEqual(ayahCounts.length, 114);
    assert.strictEqual(ayahCounts.reduce((a, b) => a + b, 0), totalAyat);
  });
});

describe("locate", () => {
  it("maps global ayah numbers to surah and ayah", () => {
    assert.deepStrictEqual(locate(1), { surah: 1, ayah: 1 });
    assert.deepStrictEqual(locate(7), { surah: 1, ayah: 7 });
    assert.deepStrictEqual(locate(8), { surah: 2, ayah: 1 });
    assert.deepStrictEqual(locate(262), { surah: 2, ayah: 255 });
    assert.deepStrictEqual(locate(6236), { surah: 114, ayah: 6 });
  });
});

describe("bundled data", () => {
  for (const name of ["quran-uthmani.json", "en.sahih.json"]) {
    it(`${name} has 6236 non-empty strings`, () => {
      const texts = loadVerses(dataFile(name));
      assert.ok(texts, "failed to load");
      assert.strictEqual(texts.length, totalAyat);
      assert.ok(texts.every((t) => t.trim() !== ""));
    });
  }

  it("holds the right ayat", () => {
    const arabic = loadVerses(dataFile("quran-uthmani.json"))!;
    const english = loadVerses(dataFile("en.sahih.json"))!;
    assert.ok(arabic[0].startsWith("بِسْمِ"));
    assert.ok(!arabic[7].includes("بِسْمِ"), "basmalah must not be glued onto 2:1");
    assert.ok(english[261].includes("Allah"));
  });
});

describe("formatVerse", () => {
  it("formats Arabic only", () => {
    assert.strictEqual(formatVerse(262, "نص"), "﴾نص﴿ (Al-Baqarah 2:255)");
  });
  it("formats English without the Arabic brackets", () => {
    assert.strictEqual(formatVerse(1, "text", "english"), "text (Al-Fatihah 1:1)");
  });
});

describe("loadVerses", () => {
  it("returns undefined for a missing or corrupt file and logs why", () => {
    const logged: string[] = [];
    const log = (m: string) => logged.push(m);
    assert.strictEqual(loadVerses("/no/such/file.json", log), undefined);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "verse-"));
    try {
      for (const [name, body] of [["bad.json", "{not json"], ["short.json", '["a","b"]']]) {
        const file = path.join(dir, name);
        fs.writeFileSync(file, body);
        assert.strictEqual(loadVerses(file, log), undefined);
      }
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
    assert.strictEqual(logged.length, 3);
  });
});

describe("verseMinutes", () => {
  it("keeps 0 (off) and positive numbers, including fractions", () => {
    assert.strictEqual(verseMinutes(0), 0);
    assert.strictEqual(verseMinutes(15), 15);
    assert.strictEqual(verseMinutes(0.5), 0.5);
  });
  it("falls back to 60 for anything unset or invalid", () => {
    for (const bad of [undefined, null, "30", -5, NaN, {}, true]) {
      assert.strictEqual(verseMinutes(bad), 60, `for ${String(bad)}`);
    }
  });
});
