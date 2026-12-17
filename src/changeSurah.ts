import * as vscode from "vscode";
import { surahMap, surahs } from "./surahsAndReciters";
import { buildStreamUrl, noSurahRadios } from "./streamUrl";

export async function getCurrentRadio(reciter: string) {
  //get the surah number from the chosen surah
  //e.g. "Al-Fatiha" => 1
  let surahNumber = 0;
  if (!noSurahRadios.includes(reciter)) {
    surahNumber = surahMap.get(await changeSurah());
  }
  return buildStreamUrl(reciter, surahNumber);
}

async function changeSurah() {
  const surah = await vscode.window.showQuickPick(surahs, {
    placeHolder: "Select a surah",
  });
  return surah;
}
