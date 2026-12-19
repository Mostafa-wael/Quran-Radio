#!/usr/bin/env node
// Opens an Extension Development Host with a throwaway profile (.vscode-test/dev-*, ignored by git), so your own
// settings and extensions are untouched. The verse appears every minute. Run `npm run dev`; edit that profile's settings to try others.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";

const user = ".vscode-test/dev-user";
const ext = ".vscode-test/dev-ext";
// The working tree is the only extension in this window. A copy installed from the Marketplace here would be an older release.
rmSync(ext, { recursive: true, force: true });
mkdirSync(`${user}/User`, { recursive: true });
if (!existsSync(`${user}/User/settings.json`)) {
  writeFileSync(`${user}/User/settings.json`, JSON.stringify({ "quranradio.verseInterval": 1 }, null, 2) + "\n");
}
const args = [`--extensionDevelopmentPath=${process.cwd()}`, `--user-data-dir=${user}`, `--extensions-dir=${ext}`, "--disable-extensions", "--new-window"];
spawn("code", args, { stdio: "inherit", shell: process.platform === "win32" }).on("exit", (c) => process.exit(c ?? 0));
