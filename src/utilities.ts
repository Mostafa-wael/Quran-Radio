// imports
import * as vscode from "vscode";
import { defaultVlcPath } from "./player";
// constants
export const appName = "quranradio";


// functions
/**
 * Returns the "vlc_path" setting, or the default VLC path for this OS.
 * Read on every play, so a changed setting applies immediately.
 * @returns The path of the vlc media player
 */
export function getMediaPlayer(): string {
    return vscode.workspace.getConfiguration(appName).get<string>("vlc_path") || defaultVlcPath();
}
