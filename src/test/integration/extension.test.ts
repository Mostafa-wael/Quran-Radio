import * as assert from "assert";
import * as vscode from "vscode";

describe("extension (running in VS Code)", () => {
  it("activates and registers its commands", async () => {
    const ext = vscode.extensions.getExtension("MostafaWael.quranradio");
    assert.ok(ext, "extension not found");
    await ext.activate();
    const commands = await vscode.commands.getCommands(true);
    for (const cmd of ["quranradio.play", "quranradio.stop", "quranradio.changeRadio"]) {
      assert.ok(commands.includes(cmd), `${cmd} not registered`);
    }
  });

  it("stop command runs without throwing", async () => {
    await vscode.commands.executeCommand("quranradio.stop");
  });
});
