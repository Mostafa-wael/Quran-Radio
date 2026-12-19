import * as assert from "assert";
import { readFileSync } from "fs";
import * as path from "path";
import { commands } from "../../commands";

// package.json and README.md are what users see on the Marketplace. These tests keep them in step with the code (see AGENTS.md ground rules).
const root = path.resolve(__dirname, "../../..");
const pkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
const readme = readFileSync(path.join(root, "README.md"), "utf8");
type Setting = { description?: string; enum?: unknown[]; enumDescriptions?: string[]; default?: unknown; scope?: string };
const settings: [string, Setting][] = Object.entries(pkg.contributes.configuration.properties);

describe("package.json", () => {
  it("contributes exactly the command ids the code registers", () => {
    const contributed = pkg.contributes.commands.map((c: { command: string }) => c.command).sort();
    assert.deepStrictEqual(Object.values(commands).sort(), contributed);
  });

  it("player paths are machine scoped, so a cloned workspace cannot make us run its executable", () => {
    for (const key of ["quranradio.playerPath", "quranradio.vlc_path"]) {
      assert.strictEqual(pkg.contributes.configuration.properties[key]?.scope, "machine", key);
    }
  });

  for (const [key, setting] of settings) {
    it(`${key} has a description and, if it is an enum, explained values and a valid default`, () => {
      assert.ok(setting.description && setting.description.length > 10, "needs a plain description");
      if (setting.enum) {
        assert.strictEqual(setting.enumDescriptions?.length, setting.enum.length, "needs one enumDescription per value");
        assert.ok(setting.enum.includes(setting.default), "default must be one of the values");
      }
    });
  }
});

describe("README.md", () => {
  const row = (key: string) => readme.split("\n").find((l) => l.startsWith(`| \`${key}\``));

  for (const [key, setting] of settings) {
    it(`settings table lists ${key}${setting.enum ? " with every allowed value" : ""}`, () => {
      const line = row(key);
      assert.ok(line, "missing from the README settings table");
      for (const value of setting.enum ?? []) {
        assert.ok(line.includes(`\`${String(value)}\``), `row does not list the value ${String(value)}`);
      }
    });
  }

  it("commands table lists every command by its title", () => {
    for (const c of pkg.contributes.commands as { title: string }[]) {
      assert.ok(readme.includes(`**${c.title}**`), `${c.title} missing from the README commands table`);
    }
  });
});
