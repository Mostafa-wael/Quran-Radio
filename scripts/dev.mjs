#!/usr/bin/env node
// Opens an Extension Development Host with a throwaway profile (.vscode-test/dev-*, ignored by git), so your own
// settings and extensions are untouched. The verse appears every minute. Run `npm run dev`; edit that profile's settings to try others.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";

const user = ".vscode-test/dev-user";
mkdirSync(`${user}/User`, { recursive: true });
if (!existsSync(`${user}/User/settings.json`)) {
  writeFileSync(`${user}/User/settings.json`, JSON.stringify({ "quranradio.verseInterval": 1 }, null, 2) + "\n");
}
const args = [`--extensionDevelopmentPath=${process.cwd()}`, `--user-data-dir=${user}`, "--extensions-dir=.vscode-test/dev-ext", "--new-window"];
spawn("code", args, { stdio: "inherit", shell: process.platform === "win32" }).on("exit", (c) => process.exit(c ?? 0));
