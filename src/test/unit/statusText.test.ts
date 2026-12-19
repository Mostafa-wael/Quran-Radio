import * as assert from "assert";
import { statusTooltip } from "../../statusText";

describe("statusTooltip", () => {
  it("names the source and offers to stop while playing", () => {
    assert.strictEqual(statusTooltip(true, "Mashary Rashid Alafasy"), "Playing: Mashary Rashid Alafasy. Click to stop.");
  });
  it("names the source and offers to play when stopped", () => {
    assert.strictEqual(statusTooltip(false, "Mashary Rashid Alafasy"), "Click to play Mashary Rashid Alafasy.");
  });
});
