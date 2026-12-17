import * as assert from "assert";
import { commands } from "../../commands";

describe("command ids", () => {
  it("match the commands contributed in package.json", () => {
    // the code registers commands from these constants; package.json must list the same ids or the palette entries break
    const pkg = require("../../../package.json");
    const contributed = pkg.contributes.commands.map((c: { command: string }) => c.command).sort();
    assert.deepStrictEqual(Object.values(commands).sort(), contributed);
  });
});
