import * as assert from "assert";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { ayahCounts, surahs, surahsArabic } from "../../catalog";
import {
  formatKhatma,
  formatVerse,
  icons,
  buttonsForHost,
  isMirroredHost,
  khatmaButtons,
  khatmaIntro,
  ayahNumber,
  ayahChoices,
  randomButtons,
  khatmaPosition,
  loadVerses,
  locate,
  needsBasmalah,
  randomAyahNumber,
  stepAyah,
  totalAyat,
  verseMinutes,
} from "../../verse";

const dataFile = (name: string) => path.join(__dirname, "../../../data", name);

describe("randomAyahNumber", () => {
  it("stays within 1..6236", () => {
    assert.strictEqual(randomAyahNumber(() => 0), 1);
    assert.strictEqual(randomAyahNumber(() => 0.9999), 6236);
  });
});

describe("locate", () => {
  it("114 surahs add up to 6236 ayat, and global ayah numbers map to surah and ayah", () => {
    assert.strictEqual(ayahCounts.length, 114);
    assert.strictEqual(ayahCounts.reduce((a, b) => a + b, 0), totalAyat);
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
  it("has an Arabic name for every surah", () => {
    assert.strictEqual(surahsArabic.length, surahs.length);
    assert.ok(surahsArabic.every((n) => /^[\u0600-\u06FF ]+$/.test(n)));
  });
  it("formats Arabic only", () => {
    assert.strictEqual(formatVerse(262, "نص"), "﴾نص﴿ (البقرة 2:255)");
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
  it("keeps 0 (off) and numbers from 1 up", () => {
    assert.strictEqual(verseMinutes(0), 0);
    assert.strictEqual(verseMinutes(1), 1);
    assert.strictEqual(verseMinutes(15), 15);
    assert.strictEqual(verseMinutes(1.5), 1.5);
  });
  it("treats a fraction below 1 minute as 1", () => {
    assert.strictEqual(verseMinutes(0.01), 1);
    assert.strictEqual(verseMinutes(0.5), 1);
  });
  it("falls back to 60 for anything unset or invalid", () => {
    for (const bad of [undefined, null, "30", -5, NaN, {}, true]) {
      assert.strictEqual(verseMinutes(bad), 60, `for ${String(bad)}`);
    }
  });
});

describe("khatma helpers", () => {
  const fakeVerses = Array.from({ length: totalAyat }, (_, i) => `t${i}`);

  it("khatmaPosition keeps valid positions and defaults to 1", () => {
    for (const bad of [undefined, 0, -3, 1.5, "7", 7000, NaN]) {
      assert.strictEqual(khatmaPosition(bad), 1);
    }
    for (const ok of [1, 255, 6236]) {
      assert.strictEqual(khatmaPosition(ok), ok);
    }
  });

  it("stepAyah wraps at both ends", () => {
    assert.deepStrictEqual(stepAyah(6236, 1), { n: 1, wrapped: true });
    assert.deepStrictEqual(stepAyah(1, -1), { n: 6236, wrapped: true });
    assert.deepStrictEqual(stepAyah(10, 1), { n: 11, wrapped: false });
  });

  it("needsBasmalah is true only for ayah 1 of surahs other than 1 and 9", () => {
    let tawbah = 0;
    for (let n = 1; n <= totalAyat; n++) {
      if (locate(n).surah === 9) {
        tawbah = n;
        break;
      }
    }
    assert.strictEqual(tawbah, 1236);
    assert.strictEqual(needsBasmalah(8), true);
    assert.strictEqual(needsBasmalah(1), false);
    assert.strictEqual(needsBasmalah(tawbah), false);
    assert.strictEqual(needsBasmalah(9), false);
  });

  it("formatKhatma prefixes the Basmalah when needed", () => {
    assert.ok(formatKhatma(8, fakeVerses, "arabic").startsWith("﴾t0﴿ ﴾t7﴿ (البقرة 2:1)"));
    assert.strictEqual(formatKhatma(9, fakeVerses, "arabic"), formatVerse(9, fakeVerses[8], "arabic"));
    assert.strictEqual(formatKhatma(8, fakeVerses, "english"), `t0 ${formatVerse(8, "t7", "english")}`);
  });

  it("formatKhatma has no Basmalah for the first and last ayah", () => {
    const all = Array.from({ length: totalAyat }, (_, k) => `t${k}`);
    assert.strictEqual(formatKhatma(1, all, "arabic"), formatVerse(1, "t0", "arabic"));
    assert.strictEqual(formatKhatma(totalAyat, all, "arabic"), formatVerse(totalAyat, `t${totalAyat - 1}`, "arabic"));
  });

  it("khatmaButtons shows read, previous, next, listen, jump in order", () => {
    assert.deepStrictEqual(khatmaButtons(), [icons.read, icons.previous, icons.next, icons.listen, icons.jump]);
  });
});

describe("jump", () => {
  it("ayahNumber is the inverse of locate for every ayah", () => {
    for (let n = 1; n <= totalAyat; n++) {
      const { surah, ayah } = locate(n);
      assert.strictEqual(ayahNumber(surah, ayah), n);
    }
  });

  it("ayahNumber throws RangeError out of range", () => {
    for (const [s, a] of [[0, 1], [115, 1], [1, 0], [1, 8], [2, 287], [1.5, 1], [2, 1.5]]) {
      assert.throws(() => ayahNumber(s, a), RangeError, `${s}:${a}`);
    }
  });

  it("ayahChoices has one item per ayah, labelled with its number", () => {
    const fake = Array.from({ length: totalAyat }, (_, i) => `text ${i + 1}`);
    const one = ayahChoices(1, fake);
    assert.strictEqual(one.length, 7);
    assert.deepStrictEqual(one[6], { ayah: 7, label: "7", description: "text 7" });
    const two = ayahChoices(2, fake);
    assert.strictEqual(two.length, 286);
    assert.strictEqual(two[0].description, "text 8");
  });

  it("ayahChoices cuts long text with an ellipsis and leaves the description empty without texts", () => {
    const long = Array.from({ length: totalAyat }, () => "x".repeat(100));
    assert.strictEqual(ayahChoices(1, long)[0].description, `${"x".repeat(60)}\u2026`);
    assert.ok(ayahChoices(2, undefined).every((c) => c.description === ""));
    assert.strictEqual(ayahChoices(2, undefined).length, 286);
  });
});

describe("random mode", () => {
  it("randomButtons shows another, listen, khatma in order", () => {
    assert.deepStrictEqual(randomButtons(), [icons.another, icons.listen, icons.khatma]);
    assert.ok(!Object.values(icons).includes("🔕"));
  });

  it("khatmaIntro names the interval, singular for 1, and the key terms", () => {
    assert.ok(khatmaIntro(30).includes("every 30 minutes"));
    assert.ok(khatmaIntro(1).includes("every 1 minute."));
    const t = khatmaIntro(60);
    for (const word of ["Al-Fatiha", "Basmalah", "Verse Mode", "random", "saved"]) {
      assert.ok(t.includes(word), word);
    }
    assert.ok(!t.includes("\u2014"));
  });

  it("khatmaIntro with the interval at 0 names the command, not 0 minutes", () => {
    const t = khatmaIntro(0);
    assert.ok(!t.includes("0 minutes"));
    assert.ok(t.includes("Quran Radio: Show a verse") && t.includes("Verse Interval"));
    assert.ok(!t.includes("\u2014"));
    assert.ok(t.split(/\s+/).length < 90);
  });
});

describe("bundled Arabic text basmalah", () => {
  const verses: string[] = JSON.parse(fs.readFileSync(dataFile("quran-uthmani.json"), "utf8"));
  const norm = (t: string) => t.replace(/\u0651/g, "");
  const basmalah = norm(verses[0]);

  it("does not start any surah 2..114 with the Basmalah", () => {
    let n = ayahCounts[0];
    for (let surah = 2; surah <= 114; surah++) {
      assert.ok(!norm(verses[n]).startsWith(basmalah), `surah ${surah} ayah 1 starts with the Basmalah`);
      n += ayahCounts[surah - 1];
    }
  });

  it("Al-Tin and Al-Qadr start with their own text", () => {
    for (const n of [6099, 6126]) {
      assert.ok(!/^بّ?ِّ?سْمِ/.test(verses[n - 1]), `ayah ${n} starts with the Basmalah`);
    }
  });

  it("buttonsForHost keeps the first button first and reverses the rest, on a copy, in Cursor only", () => {
    const input = ["a", "b", "c"];
    assert.deepStrictEqual(buttonsForHost(input, "Cursor"), ["a", "c", "b"]);
    assert.deepStrictEqual(buttonsForHost(input, "cursor"), ["a", "c", "b"]);
    assert.deepStrictEqual(buttonsForHost(["a"], "Cursor"), ["a"]);
    assert.deepStrictEqual(buttonsForHost([], "Cursor"), []);
    for (const name of ["Visual Studio Code", "Visual Studio Code - Insiders", "VSCodium", ""]) {
      assert.deepStrictEqual(buttonsForHost(input, name), input, name);
    }
    assert.deepStrictEqual(input, ["a", "b", "c"]);
  });

  it("isMirroredHost detects Cursor by any one hint", () => {
    assert.ok(isMirroredHost("Cursor", "vscode", "/usr/share/code/resources/app"));
    assert.ok(isMirroredHost("Grok Build", "vscode", "/usr/share/code/resources/app"));
    assert.ok(isMirroredHost("Visual Studio Code", "cursor", "/usr/share/code/resources/app"));
    assert.ok(isMirroredHost("Visual Studio Code", "vscode", "/usr/share/cursor/resources/app"));
    assert.ok(isMirroredHost(undefined, undefined, "/usr/share/cursor/resources/app"));
    for (const name of ["Visual Studio Code", "VSCodium", "Visual Studio Code - Insiders"]) {
      assert.ok(!isMirroredHost(name, "vscode", "/usr/share/code/resources/app"), name);
    }
    assert.ok(!isMirroredHost(undefined, undefined, undefined));
  });
});
