#!/usr/bin/env node
// Opens a VS Code window with this repo's extension installed, in a throwaway profile (.vscode-test/dev-*, ignored by git),
// so your own settings and extensions are untouched. The verse appears every minute. Run `npm run dev`.
// It packages and installs the working tree each run, so it behaves like the real release. To debug with breakpoints, press F5.
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";

const user = ".vscode-test/dev-user";
const ext = ".vscode-test/dev-ext";
const vsix = ".vscode-test/dev.vsix";
const win = process.platform === "win32"; // npx and code are .cmd files there
const profile = [`--user-data-dir=${user}`, `--extensions-dir=${ext}`];

rmSync(ext, { recursive: true, force: true });
mkdirSync(`${user}/User`, { recursive: true });
if (!existsSync(`${user}/User/settings.json`)) {
  writeFileSync(`${user}/User/settings.json`, JSON.stringify({ "quranradio.verseInterval": 1 }, null, 2) + "\n");
}
execFileSync("npx", ["vsce", "package", "-o", vsix], { stdio: "inherit", shell: win });
execFileSync("code", [...profile, "--install-extension", vsix], { stdio: "inherit", shell: win });
spawn("code", [...profile, "--new-window"], { stdio: "inherit", shell: win }).on("exit", (c) => process.exit(c ?? 0));
