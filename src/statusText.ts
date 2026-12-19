/** Tooltip of the main status bar button: names the current station or recitation. */
export function statusTooltip(playing: boolean, name: string): string {
  return playing ? `Playing: ${name}. Click to stop.` : `Click to play ${name}.`;
}
