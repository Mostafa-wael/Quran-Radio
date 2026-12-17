import { recitersMap } from "./surahsAndReciters";

// radios that stream continuously, no surah to pick
export const noSurahRadios = [
  "Amazing short Recitations",
  "Mix Recitations",
  "Beautiful Recitations",
];

/**
 * Builds the stream URL for a reciter (and surah number, ignored by live radios).
 * Pure function, no vscode dependency, so it can be unit tested.
 */
export function buildStreamUrl(reciter: string, surahNumber: number): string {
  return specialReciters(reciter, surahNumber) ||
    //most of the reciters are on this server
    //e.g. "AbdulBaset AbdulSamad [Mujawwad]" => "abdulbasitmujawwad"
    `https://cdn.islamic.network/quran/audio-surah/128/ar.${recitersMap.get(reciter)}/${surahNumber}.mp3`;
}

//here we need to make a special case for each reciter as they are on different servers
function specialReciters(reciter: string, surahNumber: number) {
  if (reciter === "Amazing short Recitations") {
    return "https://qurango.net/radio/tarateel";
  } else if (reciter === "Mix Recitations") {
    return "https://Qurango.net/radio/mix";
  } else if (reciter === "Beautiful Recitations") {
    return "https://qurango.net/radio/salma";
  } else if (reciter === "Ra'ad Al-Kurdi") {
    return `https://server6.mp3quran.net/kurdi/${surahNumber
      .toString()
      .padStart(3, "0")}.mp3`;
  } else if (reciter === "Mahmoud Khalil Al-Husary") {
    return `https://server13.mp3quran.net/husr/${surahNumber
      .toString()
      .padStart(3, "0")}.mp3`;
  } else if (reciter === "Mahmoud Khalil Al-Husary [Mujawwad]") {
    return `https://server13.mp3quran.net/husr/Almusshaf-Al-Mojawwad/${surahNumber
      .toString()
      .padStart(3, "0")}.mp3`;
  } else if (reciter === "Mahmoud Khalil Al-Husary [Rewayat-Warsh-A-n-Nafi]") {
    return `https://server13.mp3quran.net/husr/Rewayat-Warsh-A-n-Nafi/${surahNumber
      .toString()
      .padStart(3, "0")}.mp3`;
  } else if (reciter === "AbdulBaset AbdulSamad [Rewayat-Warsh-A-n-Nafi]") {
    return `https://server7.mp3quran.net/basit/Rewayat-Warsh-A-n-Nafi/${surahNumber
      .toString()
      .padStart(3, "0")}.mp3`;
  }
  return false;
}
