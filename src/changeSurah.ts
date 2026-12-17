import * as vscode from "vscode";
import { surahMap, surahs } from "./surahsAndReciters";
import { buildStreamUrl, noSurahRadios } from "./streamUrl";

/**
 * @returns the stream URL, or undefined if the surah picker was cancelled
 */
export async function getCurrentRadio(reciter: string) {
  //get the surah number from the chosen surah
  //e.g. "Al-Fatiha" => 1
  let surahNumber = 0;
  if (!noSurahRadios.includes(reciter)) {
    const surah = await changeSurah();
    if (!surah) {
      return undefined;
    }
    surahNumber = surahMap.get(surah);
  }
  return buildStreamUrl(reciter, surahNumber);
}

async function changeSurah() {
  const surah = await vscode.window.showQuickPick(surahs, {
    placeHolder: "Select a surah",
  });
  return surah;
}
