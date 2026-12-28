import * as assert from "assert";
import { commands as ids } from "../../commands";
import * as player from "../../player";
import * as radio from "../../radio";
import { showStatusBar } from "../../statusBar";
import { fake } from "./helpers/fakeVscode";
import { stubExports } from "./helpers/stub";

describe("status bar", () => {
  let state: player.PlayState;
  let name: string;
  let pushState: (s: player.PlayState) => void;
  let pushSource: () => void;
  let unsubscribed: number;
  let restore: () => void;
  const [play, change] = [() => fake.statusItems[0], () => fake.statusItems[1]]; // the two items showStatusBar creates

  beforeEach(() => {
    fake.reset();
    state = "stopped";
    name = "Amazing short Recitations";
    unsubscribed = 0;
    restore = stubExports(player, {
      getState: () => state,
      onStateChange: (fn: (s: player.PlayState) => void) => {
        pushState = (s) => fn((state = s));
        return () => unsubscribed++;
      },
    });
    const restoreRadio = stubExports(radio, {
      currentSourceName: () => name,
      onSourceChange: (fn: () => void) => {
        pushSource = fn;
        return { dispose: () => unsubscribed++ };
      },
    });
    const restorePlayer = restore;
    restore = () => {
      restorePlayer();
      restoreRadio();
    };
  });
  afterEach(() => restore());

  it("offers play while stopped, with the station in the tooltip, and the change button next to it", () => {
    const bar = showStatusBar();
    assert.deepStrictEqual([play().text, play().command, play().tooltip, play().visible], ["▶ Quran Radio", ids.play, "Click to play Amazing short Recitations.", true]);
    assert.deepStrictEqual([change().command, change().visible], [ids.changeRadio, true]);
    bar.dispose();
  });

  it("flips to stop while playing, and back", () => {
    const bar = showStatusBar();
    pushState("playing");
    assert.deepStrictEqual([play().text, play().command, play().tooltip], ["◼ Quran Radio", ids.stop, "Playing: Amazing short Recitations. Click to stop."]);
    pushState("stopped");
    assert.strictEqual(play().command, ids.play);
    bar.dispose();
  });

  it("names the new station as soon as the user picks one", () => {
    const bar = showStatusBar();
    name = "Mashary Rashid Alafasy (surah 1)";
    pushSource();
    assert.strictEqual(play().tooltip, "Click to play Mashary Rashid Alafasy (surah 1).");
    bar.dispose();
  });

  it("creates nothing on import, only when shown, and disposing hides both items", () => {
    assert.strictEqual(fake.statusItems.length, 0);
    const bar = showStatusBar();
    assert.strictEqual(fake.statusItems.length, 2);
    bar.dispose();
    assert.deepStrictEqual([play().visible, change().visible], [false, false]);
  });

  it("dispose unsubscribes from the player and the station", () => {
    showStatusBar().dispose();
    assert.strictEqual(unsubscribed, 2);
  });
});
