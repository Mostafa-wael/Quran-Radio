import * as assert from "assert";
import { Station, categories, liveStations, reciters, stations, surahs, surahNumber } from "../../catalog";

const url = (name: string, n: number) => {
  const station = stations.find((s) => s.name === name);
  assert.ok(station, `no station ${name}`);
  return station.kind === "live" ? station.url : station.url(n);
};

// Current URL for every radio at surah 2. Pins today's behaviour so refactors can't break a station silently.
const expectedAtSurah2 = new Map<string, string>([
  ["AbdulBaset AbdulSamad [Rewayat-Warsh-A-n-Nafi]", "https://server7.mp3quran.net/basit/Rewayat-Warsh-A-n-Nafi/002.mp3"],
  ["AbdulBaset AbdulSamad [Murattal]", "https://cdn.islamic.network/quran/audio-surah/128/ar.abdulbasitmurattal/2.mp3"],
  ["AbdulBaset AbdulSamad [Mujawwad]", "https://cdn.islamic.network/quran/audio-surah/128/ar.abdulbasitmujawwad/2.mp3"],
  ["Amazing short Recitations", "https://qurango.net/radio/tarateel"],
  ["Ahmed ibn Ali al-Ajamy", "https://cdn.islamic.network/quran/audio-surah/128/ar.ahmedalajmi/2.mp3"],
  ["Ayman Swed", "https://cdn.islamic.network/quran/audio-surah/128/ar.aymanswed/2.mp3"],
  ["Bandar Balila", "https://cdn.islamic.network/quran/audio-surah/128/ar.bandarbalila/2.mp3"],
  ["Beautiful Recitations", "https://qurango.net/radio/salma"],
  ["Laayoun El Kouchi", "https://cdn.islamic.network/quran/audio-surah/128/ar.laayounelkouchi/2.mp3"],
  ["Ra'ad Al-Kurdi", "https://server6.mp3quran.net/kurdi/002.mp3"],
  ["Mahmoud Khalil Al-Husary", "https://server13.mp3quran.net/husr/002.mp3"],
  ["Mahmoud Khalil Al-Husary [Rewayat-Warsh-A-n-Nafi]", "https://server13.mp3quran.net/husr/Rewayat-Warsh-A-n-Nafi/002.mp3"],
  ["Mahmoud Khalil Al-Husary [Mujawwad]", "https://server13.mp3quran.net/husr/Almusshaf-Al-Mojawwad/002.mp3"],
  ["Mahmud Ali Al Banna", "https://cdn.islamic.network/quran/audio-surah/128/ar.mahmoudalialbanna/2.mp3"],
  ["Mashary Rashid Alafasy", "https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy/2.mp3"],
  ["Mohamed Al-Tablawi", "https://cdn.islamic.network/quran/audio-surah/128/ar.mohamedtablawi/2.mp3"],
  ["Muhammad Siddeeq al-Minshawi [Mujawwad]", "https://cdn.islamic.network/quran/audio-surah/128/ar.muhammadsiddiqalminshawimujawwad/2.mp3"],
  ["Mostafa Ismaeel", "https://cdn.islamic.network/quran/audio-surah/128/ar.mustafaismail/2.mp3"],
  ["Mix Recitations", "https://Qurango.net/radio/mix"],
  ["Nasser Alqatami", "https://cdn.islamic.network/quran/audio-surah/128/ar.nasseralqatami/2.mp3"],
  ["Yasser Al_Dosari", "https://cdn.islamic.network/quran/audio-surah/128/ar.yasseraldossari/2.mp3"],
  ["Yasser Salama", "https://cdn.islamic.network/quran/audio-surah/128/ar.yassersalama/2.mp3"],
]);

describe("stations", () => {
  it("lists every radio, in the same picker order as 1.0.0", () => {
    assert.deepStrictEqual(stations.map((s) => s.name), [...expectedAtSurah2.keys()]);
  });

  for (const [radio, expected] of expectedAtSurah2) {
    it(`builds the URL for ${radio}`, () => {
      assert.strictEqual(url(radio, 2), expected);
    });
  }

  it("never produces an undefined segment for the first and last surah", () => {
    for (const station of stations) {
      for (const n of [1, 114]) {
        const u = station.kind === "live" ? station.url : station.url(n);
        assert.ok(u.startsWith("https://"), u);
        assert.ok(!u.includes("undefined"), u);
      }
    }
  });

  it("live radios have a fixed URL, no surah", () => {
    const live = stations.filter((s) => s.kind === "live").map((s) => s.name);
    assert.deepStrictEqual(live, ["Amazing short Recitations", "Beautiful Recitations", "Mix Recitations"]);
    for (const station of stations.filter((s) => s.kind === "live")) {
      assert.strictEqual(typeof station.url, "string");
    }
  });
});

describe("surahs", () => {
  it("has all 114 surahs, unique, in mushaf order", () => {
    assert.strictEqual(surahs.length, 114);
    assert.strictEqual(new Set(surahs).size, 114);
    assert.strictEqual(surahNumber("Al-Fatihah"), 1);
    assert.strictEqual(surahNumber("Yunus"), 10);
    assert.strictEqual(surahNumber("Al-Lail"), 92);
    assert.strictEqual(surahNumber("An-Nas"), 114);
    assert.strictEqual(surahNumber("not a surah"), undefined);
  });
});

describe("package.json security", () => {
  it("vlc_path can only be set in user settings, not by a workspace", () => {
    // vlc_path is run through a shell; a workspace-scoped value would let a cloned repo run commands.
    const pkg = require("../../../package.json");
    assert.strictEqual(pkg.contributes.configuration.properties["quranradio.vlc_path"].scope, "machine");
  });
  it("playerPath is also machine scoped, for the same reason", () => {
    const pkg = require("../../../package.json");
    assert.strictEqual(pkg.contributes.configuration.properties["quranradio.playerPath"].scope, "machine");
  });
  it("verseMode is a random/khatma enum that defaults to random", () => {
    const pkg = require("../../../package.json");
    const setting = pkg.contributes.configuration.properties["quranradio.verseMode"];
    assert.ok(setting, "quranradio.verseMode is missing");
    assert.strictEqual(setting.type, "string");
    assert.deepStrictEqual(setting.enum, ["random", "khatma"]);
    assert.strictEqual(setting.default, "random");
    assert.deepStrictEqual(setting.enumDescriptions, [
      "A random verse each time.",
      "Verses in order from Al-Fatiha, so you can read the whole Quran. Buttons are icons: read, previous, next, listen, restart.",
    ]);
  });
});

describe("mp3quran.net fallbacks", () => {
  const onIslamicNetwork = (s: Station) => s.kind === "recited" && s.url(1).includes("cdn.islamic.network");
  // mp3quran.net only has a different style for these two, so they have no fallback
  const noFallback = ["Ayman Swed", "Laayoun El Kouchi"];
  const fallback = (name: string, n: number) => {
    const station = stations.find((s) => s.name === name);
    const f = station?.kind === "recited" ? station.fallbackUrl : undefined;
    assert.ok(f, `no fallback for ${name}`);
    return f(n);
  };

  it("every reciter on cdn.islamic.network with a same-style copy has one, zero-padded on cdn.mp3quran.net", () => {
    const reciters = stations.filter((s) => onIslamicNetwork(s) && !noFallback.includes(s.name));
    assert.strictEqual(reciters.length, 12);
    for (const s of reciters) {
      assert.match(fallback(s.name, 2), /^https:\/\/cdn\.mp3quran\.net\/audio\/[a-z-]+\/r\d\/002\.mp3$/, s.name);
    }
  });

  it("live radios, reciters already on mp3quran.net, and different-style copies have none", () => {
    for (const s of stations.filter((s) => !onIslamicNetwork(s) || noFallback.includes(s.name))) {
      assert.strictEqual(s.kind === "recited" ? s.fallbackUrl : undefined, undefined, s.name);
    }
  });

  it("Bandar Balila surah 114, empty on the main CDN, falls back to mp3quran.net", () => {
    assert.strictEqual(fallback("Bandar Balila", 114), "https://cdn.mp3quran.net/audio/bandar-baleela/r1/114.mp3");
  });
});

describe("ayah audio", () => {
  it("the default verse reciter has one file per ayah, numbered across the whole Quran", () => {
    const station = stations.find((s) => s.name === "Mashary Rashid Alafasy");
    assert.ok(station && station.kind === "recited" && station.ayahUrl);
    assert.strictEqual(station.ayahUrl(262), "https://cdn.islamic.network/quran/audio/128/ar.alafasy/262.mp3");
  });
});

describe("picker categories", () => {
  it("live radios and reciters are non-empty, correctly filtered and together are all stations", () => {
    assert.ok(liveStations().length > 0 && reciters().length > 0);
    assert.ok(liveStations().every((s) => s.kind === "live"));
    assert.ok(reciters().every((s) => s.kind === "recited"));
    assert.deepStrictEqual([...liveStations(), ...reciters()].map((s) => s.name).sort(), stations.map((s) => s.name).sort());
  });

  it("category labels are fixed", () => {
    assert.deepStrictEqual(categories.live, { label: "$(broadcast) Live radio", description: "Streams that play all day" });
    assert.deepStrictEqual(categories.recited, { label: "$(book) Recitations by reciter", description: "Pick a reciter, then a surah" });
  });
});
