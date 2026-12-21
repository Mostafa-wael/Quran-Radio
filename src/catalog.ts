// Every station shown in the picker, in picker order. Add a reciter by adding one line here.

/** A radio that streams continuously. */
export interface LiveStation {
  kind: "live";
  name: string;
  url: string;
}

/** A reciter; the user picks one surah (1-114) to play. */
export interface RecitedStation {
  kind: "recited";
  name: string;
  url(surah: number): string;
  /** One ayah by its number in the whole Quran (1-6236), where the server has per-ayah files. */
  ayahUrl?(ayah: number): string;
  /** Same recitation on mp3quran.net, used when url() doesn't serve audio. */
  fallbackUrl?(surah: number): string;
}

export type Station = LiveStation | RecitedStation;

const live = (name: string, url: string): Station => ({ kind: "live", name, url });
// mp3quran.net servers use zero-padded file names, e.g. 002.mp3
const mp3quranFile = (base: string, n: number) => `${base}/${n.toString().padStart(3, "0")}.mp3`;
// most reciters are on this server, keyed by an id; some of its files are empty, so each has an mp3quran.net fallback
const islamicNetwork = (name: string, id: string, fallbackBase?: string): Station => ({
  kind: "recited",
  name,
  url: (n) => `https://cdn.islamic.network/quran/audio-surah/128/ar.${id}/${n}.mp3`,
  ayahUrl: (n) => `https://cdn.islamic.network/quran/audio/128/ar.${id}/${n}.mp3`,
  fallbackUrl: fallbackBase ? (n) => mp3quranFile(fallbackBase, n) : undefined,
});
const mp3quran = (name: string, base: string): Station => ({ kind: "recited", name, url: (n) => mp3quranFile(base, n) });

export const stations: Station[] = [
  mp3quran("AbdulBaset AbdulSamad [Rewayat-Warsh-A-n-Nafi]", "https://server7.mp3quran.net/basit/Rewayat-Warsh-A-n-Nafi"),
  islamicNetwork("AbdulBaset AbdulSamad [Murattal]", "abdulbasitmurattal", "https://cdn.mp3quran.net/audio/abdulbasit-abdulsamad/r3"),
  islamicNetwork("AbdulBaset AbdulSamad [Mujawwad]", "abdulbasitmujawwad", "https://cdn.mp3quran.net/audio/abdulbasit-abdulsamad/r1"),
  live("Amazing short Recitations", "https://qurango.net/radio/tarateel"),
  islamicNetwork("Ahmed ibn Ali al-Ajamy", "ahmedalajmi", "https://cdn.mp3quran.net/audio/ahmad-ajmi/r1"),
  islamicNetwork("Ayman Swed", "aymanswed"), // no fallback: mp3quran.net only has his Mo'lim (teaching) recording
  islamicNetwork("Bandar Balila", "bandarbalila", "https://cdn.mp3quran.net/audio/bandar-baleela/r1"),
  live("Beautiful Recitations", "https://qurango.net/radio/salma"),
  mp3quran("Idrees Abkar", "https://cdn.mp3quran.net/audio/idrees-abkar/r1"),
  islamicNetwork("Laayoun El Kouchi", "laayounelkouchi"), // no fallback: mp3quran.net only has the Warsh rewayat
  mp3quran("Ra'ad Al-Kurdi", "https://server6.mp3quran.net/kurdi"),
  mp3quran("Mahmoud Khalil Al-Husary", "https://server13.mp3quran.net/husr"),
  mp3quran("Mahmoud Khalil Al-Husary [Rewayat-Warsh-A-n-Nafi]", "https://server13.mp3quran.net/husr/Rewayat-Warsh-A-n-Nafi"),
  mp3quran("Mahmoud Khalil Al-Husary [Mujawwad]", "https://server13.mp3quran.net/husr/Almusshaf-Al-Mojawwad"),
  islamicNetwork("Mahmud Ali Al Banna", "mahmoudalialbanna", "https://cdn.mp3quran.net/audio/mahmoud-banna/r1"),
  islamicNetwork("Mashary Rashid Alafasy", "alafasy", "https://cdn.mp3quran.net/audio/mishary-alafasy/r1"),
  islamicNetwork("Mohamed Al-Tablawi", "mohamedtablawi", "https://cdn.mp3quran.net/audio/muhammad-tablawi/r1"),
  islamicNetwork("Muhammad Siddeeq al-Minshawi [Mujawwad]", "muhammadsiddiqalminshawimujawwad", "https://cdn.mp3quran.net/audio/muhammad-minshawi/r2"),
  islamicNetwork("Mostafa Ismaeel", "mustafaismail", "https://cdn.mp3quran.net/audio/mustafa-ismail/r1"),
  live("Mix Recitations", "https://Qurango.net/radio/mix"),
  islamicNetwork("Nasser Alqatami", "nasseralqatami", "https://cdn.mp3quran.net/audio/nasser-qatami/r1"),
  islamicNetwork("Yasser Al_Dosari", "yasseraldossari", "https://cdn.mp3quran.net/audio/yasser-dosari/r1"),
  islamicNetwork("Yasser Salama", "yassersalama", "https://cdn.mp3quran.net/audio/yasser-salama/r1"),
];

/** Surah names in mushaf order: surahs[0] is surah 1. */
export const liveStations = (): LiveStation[] => stations.filter((s): s is LiveStation => s.kind === "live");
export const reciters = (): RecitedStation[] => stations.filter((s): s is RecitedStation => s.kind === "recited");

/** First-level picker choices of "Change radio or reciter". */
export const categories = {
  live: { label: "$(broadcast) Live radio", description: "Streams that play all day" },
  recited: { label: "$(book) Recitations by reciter", description: "Pick a reciter, then a surah" },
};

export const surahs = [
  "Al-Fatihah",
  "Al-Baqarah",
  "Al-Imran",
  "An-Nisa",
  "Al-Ma'idah",
  "Al-An'am",
  "Al-A'raf",
  "Al-Anfal",
  "At-Taubah",
  "Yunus",
  "Hud",
  "Yusuf",
  "Ar-Ra'd",
  "Ibrahim",
  "Al-Hijr",
  "An-Nahl",
  "Al-Isra",
  "Al-Kahf",
  "Maryam",
  "Ta-Ha",
  "Al-Anbiya",
  "Al-Hajj",
  "Al-Mu'minun",
  "An-Nur",
  "Al-Furqan",
  "Ash-Shu'ara",
  "An-Naml",
  "Al-Qasas",
  "Al-'Ankabut",
  "Ar-Rum",
  "Luqman",
  "As-Sajdah",
  "Al-Ahzab",
  "Saba",
  "Fatir",
  "Ya-Sin",
  "As-Saffat",
  "Sad",
  "Az-Zumar",
  "Ghafir",
  "Fussilat",
  "Ash-Shura",
  "Az-Zukhruf",
  "Ad-Dukhan",
  "Al-Jathiya",
  "Al-Ahqaf",
  "Muhammad",
  "Al-Fath",
  "Al-Hujurat",
  "Qaf",
  "Adh-Dhariyat",
  "At-Tur",
  "An-Najm",
  "Al-Qamar",
  "Ar-Rahman",
  "Al-Waqi'ah",
  "Al-Hadid",
  "Al-Mujadila",
  "Al-Hashr",
  "Al-Mumtahanah",
  "As-Saff",
  "Al-Jumu'ah",
  "Al-Munafiqun",
  "At-Taghabun",
  "At-Talaq",
  "At-Tahrim",
  "Al-Mulk",
  "Al-Qalam",
  "Al-Haqqah",
  "Al-Ma'arij",
  "Nuh",
  "Al-Jinn",
  "Al-Muzzammil",
  "Al-Muddaththir",
  "Al-Qiyamah",
  "Al-Insan",
  "Al-Mursalat",
  "An-Naba",
  "an-Naziat",
  "Abasa",
  "At-Takwir",
  "Al-Infitar",
  "Al-Mutaffifin",
  "Al-Inshiqaq",
  "Al-Buruj",
  "At-Tariq",
  "Al-A'la",
  "Al-Ghashiyah",
  "Al-Fajr",
  "Al-Balad",
  "Ash-Shams",
  "Al-Lail",
  "Ad-Dhuha",
  "Al-Inshirah",
  "At-Tin",
  "Al-'Alaq",
  "Al-Qadr",
  "Al-Bayyinah",
  "Az-Zalzalah",
  "Al-'Adiyat",
  "Al-Qari'ah",
  "At-Takathur",
  "Al-'Asr",
  "Al-Humazah",
  "Al-Fil",
  "Quraysh",
  "Al-Ma'un",
  "Al-Kauthar",
  "Al-Kafirun",
  "An-Nasr",
  "Al-Masad",
  "Al-Ikhlas",
  "Al-Falaq",
  "An-Nas",
];

/** 1-based surah number, or undefined for an unknown name. */
export function surahNumber(name: string): number | undefined {
  const i = surahs.indexOf(name);
  return i < 0 ? undefined : i + 1;
}

/** Number of ayat in each surah, in mushaf order: ayahCounts[0] is surah 1. Sums to 6236. */
export const ayahCounts = [
  7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128, 111, 110, 98, 135,
  112, 78, 118, 64, 77, 227, 93, 88, 69, 60, 34, 30, 73, 54, 45, 83, 182, 88, 75, 85,
  54, 53, 89, 59, 37, 35, 38, 29, 18, 45, 60, 49, 62, 55, 78, 96, 29, 22, 24, 13,
  14, 11, 11, 18, 12, 12, 30, 52, 52, 44, 28, 28, 20, 56, 40, 31, 50, 40, 46, 42,
  29, 19, 36, 25, 22, 17, 19, 26, 30, 20, 15, 21, 11, 8, 8, 19, 5, 8, 8, 11,
  11, 8, 3, 9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6,
];
