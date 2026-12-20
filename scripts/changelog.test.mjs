import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { section, release } from "./changelog.mjs";

const log = `# Changelog

## [Unreleased]

### Fixed
- A bug.

## [1.0.0] - 2022-10-07

### Added
- Old stuff.
`;

test("section returns a version's body and nothing past the next heading", () => {
  assert.equal(section(log, "Unreleased"), "### Fixed\n- A bug.");
  assert.equal(section(log, "1.0.0"), "### Added\n- Old stuff.");
  assert.equal(section(log, "9.9.9"), undefined);
});

test("release moves Unreleased entries under the new version and leaves Unreleased empty", () => {
  const out = release(log, "1.0.1", "2026-12-18");
  assert.equal(section(out, "Unreleased"), undefined);
  assert.equal(section(out, "1.0.1"), "### Fixed\n- A bug.");
  assert.ok(out.indexOf("## [1.0.1] - 2026-12-18") < out.indexOf("## [1.0.0]"));
});

test("release refuses an empty Unreleased section or a duplicate version", () => {
  assert.throws(() => release(release(log, "1.0.1", "d"), "1.0.2", "d"), /no entries/);
  assert.throws(() => release(log, "1.0.0", "d"), /already has/);
});

test("the CLI exits 1 with a clear message for a version with no notes (the release workflow relies on it)", () => {
  const run = spawnSync(process.execPath, [fileURLToPath(new URL("./changelog.mjs", import.meta.url)), "notes", "0.0.0-none"], { encoding: "utf8" });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /no entries for \[0\.0\.0-none\]/);
});
