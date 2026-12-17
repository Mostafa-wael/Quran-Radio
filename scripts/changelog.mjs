#!/usr/bin/env node
// Release helper for CHANGELOG.md (Keep a Changelog format). No dependencies.
//   node scripts/changelog.mjs prepare <patch|minor|major>  bump package.json, turn [Unreleased] into [x.y.z] - date
//   node scripts/changelog.mjs notes <x.y.z>                print that version's notes (fails if missing or empty)
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

/** Body under "## [name]" up to the next "## [" heading, trimmed; undefined if missing or empty. */
export function section(changelog, name) {
  const lines = changelog.split("\n");
  const start = lines.findIndex((l) => l.startsWith(`## [${name}]`));
  if (start < 0) {
    return undefined;
  }
  const next = lines.findIndex((l, i) => i > start && l.startsWith("## ["));
  const body = lines.slice(start + 1, next < 0 ? lines.length : next).join("\n").trim();
  return body || undefined;
}

/** Moves the [Unreleased] entries under a new "## [version] - date" heading. */
export function release(changelog, version, date) {
  if (!section(changelog, "Unreleased")) {
    throw new Error("CHANGELOG.md: [Unreleased] has no entries. Describe the changes before releasing.");
  }
  if (changelog.includes(`## [${version}]`)) {
    throw new Error(`CHANGELOG.md already has a [${version}] section.`);
  }
  return changelog.replace("## [Unreleased]", `## [Unreleased]\n\n## [${version}] - ${date}`);
}

function main([command, arg]) {
  if (command === "notes" && arg) {
    const notes = section(readFileSync("CHANGELOG.md", "utf8"), arg);
    if (!notes) {
      throw new Error(`CHANGELOG.md has no entries for [${arg}].`);
    }
    process.stdout.write(notes + "\n");
  } else if (command === "prepare" && ["patch", "minor", "major"].includes(arg)) {
    const changelog = readFileSync("CHANGELOG.md", "utf8");
    if (!section(changelog, "Unreleased")) {
      // check before touching package.json
      throw new Error("CHANGELOG.md: [Unreleased] has no entries. Describe the changes before releasing.");
    }
    execFileSync("npm", ["version", arg, "--no-git-tag-version"], { stdio: "inherit", shell: process.platform === "win32" });
    const { version } = JSON.parse(readFileSync("package.json", "utf8"));
    writeFileSync("CHANGELOG.md", release(changelog, version, new Date().toISOString().slice(0, 10)));
    console.log(`Prepared ${version}. Open a PR, merge it, then: git tag v${version} && git push origin v${version}`);
  } else {
    throw new Error("usage: changelog.mjs prepare <patch|minor|major> | notes <x.y.z>");
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main(process.argv.slice(2));
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}
