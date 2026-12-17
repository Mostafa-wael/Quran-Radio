// imports
import * as vscode from "vscode";
import { playStream, setStreamUrl, stopStream } from "./stream";
import { getCurrentRadio } from "./changeSurah";
import { radios } from "./surahsAndReciters";

// functions
/**
 * Choose from multiple radio stations.
 */
export async function changeRadio() {
  const radio = await vscode.window.showQuickPick(radios, {
    placeHolder: "Select a radio",
  });
  if (!radio) {
    return; // picker cancelled
  }
  const url = await getCurrentRadio(radio);
  if (!url) {
    return; // surah picker cancelled
  }
  setStreamUrl(url);
  vscode.window.showInformationMessage("Current radio is: " + radio);
  // play the radio when chosen
  stopStream();
  playStream();
}
