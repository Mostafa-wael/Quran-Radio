import * as assert from "assert";
import { mkdtempSync } from "fs";
import { mock } from "node:test";
import { tmpdir } from "os";
import * as path from "path";
import type * as vscode from "vscode";
import * as radio from "../../radio";
import { ayahNumber, buttonsForHost, formatKhatma, formatVerse, icons, khatmaButtons, khatmaIntro, loadVerses, randomButtons } from "../../verse";
import { startVerseNotifier } from "../../verseNotifier";
import { fake } from "./helpers/fakeVscode";
import { stubExports } from "./helpers/stub";

const root = path.resolve(__dirname, "../../.."); // the repo, where data/ lives
const verses = loadVerses(path.join(root, "data", "quran-uthmani.json"))!;
const key = "quranradio.khatmaAyah";
const minute = 60 * 1000;

/** The text the user sees for a khatma ayah, and for a random verse. */
const khatma = (n: number) => formatKhatma(n, verses, "arabic");
const messages = (kind = "info") => fake.shown.filter((s) => s.kind === kind && !s.modal).map((s) => s.message);
const neverAnswered = () => new Promise<never>(() => undefined); // a notification the user leaves open

let listened: number[];
let logs: string[];
let notifiers: { dispose(): void }[];
let restore: () => void;

/** Starts the notifier like activate() does. Settings are preset, so nothing fires until the test says so. */
function start(opts: { mode?: string; interval?: number; state?: Record<string, unknown>; extensionPath?: string } = {}) {
  fake.presetConfig("verseMode", opts.mode ?? "random");
  fake.presetConfig("verseInterval", opts.interval ?? 0);
  const state = fake.globalState(opts.state);
  const context = { extensionPath: opts.extensionPath ?? root, globalState: state } as unknown as vscode.ExtensionContext;
  const notifier = startVerseNotifier(context, (m) => logs.push(m));
  notifiers.push(notifier);
  return { show: notifier.show, state };
}

/** Starts khatma mode at ayah `n`, shows it, and applies the user's answers in order. */
async function khatmaAt(n: number, ...answers: unknown[]) {
  const s = start({ mode: "khatma", state: { [key]: n } });
  fake.answer(...answers);
  s.show();
  await fake.settle();
  return s;
}

describe("verse notifier", () => {
  beforeEach(() => {
    fake.reset();
    listened = [];
    logs = [];
    notifiers = [];
    restore = stubExports(radio, { playAyah: async (n: number) => void listened.push(n) });
  });
  afterEach(() => {
    notifiers.forEach((n) => n.dispose());
    restore();
    mock.timers.reset();
  });

  describe("Cursor", () => {
    // Cursor makes the first action blue and draws it on the right, so the tick stays first and the rest are reversed
    it("shows the tick first (blue) and the other khatma buttons reversed, and each still does its action", async () => {
      for (const [button, n] of [[icons.next, 6], [icons.previous, 4]] as const) {
        fake.reset();
        fake.appName = "Cursor";
        const { state } = await khatmaAt(5, button);
        assert.deepStrictEqual(fake.shown[0].items, [icons.read, icons.jump, icons.listen, icons.next, icons.previous]);
        assert.strictEqual(state.data[key], n);
      }
    });

    it("shows the refresh button first (blue) and the other random buttons reversed, and each still does its action", async () => {
      fake.appName = "Cursor";
      const s = start();
      fake.answer(icons.khatma, "Switch to khatma");
      s.show();
      await fake.settle();
      assert.deepStrictEqual(fake.shown[0].items, [icons.another, icons.khatma, icons.listen]);
      assert.deepStrictEqual(fake.updates.map((u) => u.value), ["khatma"]);
    });

    it("detects Cursor by URI scheme or install path alone", async () => {
      for (const set of [() => { fake.uriScheme = "cursor"; }, () => { fake.appRoot = "/usr/share/cursor/resources/app"; }, () => { fake.appName = "Grok Build"; }]) {
        fake.reset();
        set();
        await khatmaAt(5);
        assert.deepStrictEqual(fake.shown[0].items, [icons.read, icons.jump, icons.listen, icons.next, icons.previous]);
      }
    });

    it("keeps the order in VS Code", async () => {
      await khatmaAt(5);
      assert.deepStrictEqual(fake.shown[0].items, buttonsForHost(khatmaButtons(), "Visual Studio Code"));
      assert.deepStrictEqual(fake.shown[0].items, khatmaButtons());
    });
  });

  describe("random mode", () => {
    let random: () => number;
    beforeEach(() => {
      random = Math.random;
      Math.random = () => 0; // ayah 1
    });
    afterEach(() => {
      Math.random = random;
    });

    it("shows a verse with another, listen and khatma buttons", () => {
      start().show();
      assert.deepStrictEqual(fake.shown.map((s) => [s.message, s.items]), [[formatVerse(1, verses[0], "arabic"), randomButtons()]]);
    });

    it("another shows a second verse, listen plays this ayah", async () => {
      const { show } = start();
      fake.answer(icons.another, icons.listen);
      show();
      await fake.settle();
      assert.strictEqual(messages().length, 2);
      assert.deepStrictEqual(listened, [1]);
    });

    it("khatma explains the mode in a modal, and switching saves it and shows the saved ayah", async () => {
      const { show } = start({ interval: 30, state: { [key]: 7 } });
      fake.answer(icons.khatma, "Switch to khatma");
      show();
      await fake.settle();
      const modal = fake.shown.find((s) => s.modal)!;
      assert.strictEqual(modal.message, khatmaIntro(30));
      assert.deepStrictEqual(fake.updates, [{ key: "verseMode", value: "khatma", target: "global" }]);
      assert.strictEqual(messages().pop(), khatma(7));
    });

    it("switching also writes the workspace value when the workspace overrides the mode", async () => {
      const { show } = start();
      fake.presetConfig("verseMode", "random", "workspace");
      fake.answer(icons.khatma, "Switch to khatma");
      show();
      await fake.settle();
      assert.deepStrictEqual(fake.updates.map((u) => u.target), ["global", "workspace"]);
    });

    it("dismissing the modal changes nothing", async () => {
      const { show } = start();
      fake.answer(icons.khatma);
      show();
      await fake.settle();
      assert.deepStrictEqual(fake.updates, []);
      assert.strictEqual(messages().length, 1);
    });
  });

  describe("khatma mode", () => {
    it("shows the saved ayah with its buttons (ayah 8 is the start of Al-Baqarah, so it carries the Basmalah)", async () => {
      await khatmaAt(8);
      assert.deepStrictEqual(fake.shown.map((s) => [s.message, s.items]), [[khatma(8), khatmaButtons()]]);
    });

    it("starts at ayah 1 when the saved position is corrupt", async () => {
      for (const bad of ["abc", 0, 7000, null]) {
        fake.reset();
        await khatmaAt(bad as number);
        assert.strictEqual(messages()[0], khatma(1), `saved ${String(bad)}`);
      }
    });

    it("next saves the following ayah and shows it", async () => {
      const { state } = await khatmaAt(5, icons.next);
      assert.strictEqual(state.data[key], 6);
      assert.deepStrictEqual(messages(), [khatma(5), khatma(6)]);
    });

    it("previous saves the earlier ayah and shows it", async () => {
      const { state } = await khatmaAt(5, icons.previous);
      assert.strictEqual(state.data[key], 4);
      assert.deepStrictEqual(messages(), [khatma(5), khatma(4)]);
    });

    it("read saves the following ayah and shows nothing more until the next tick", async () => {
      const { state } = await khatmaAt(5, icons.read);
      assert.strictEqual(state.data[key], 6);
      assert.deepStrictEqual(messages(), [khatma(5)]);
    });

    it("listen plays this ayah and keeps the position", async () => {
      const { state } = await khatmaAt(5, icons.listen);
      assert.deepStrictEqual(listened, [5]);
      assert.strictEqual(state.data[key], 5);
    });

    it("finishing the Quran wraps to ayah 1 and says so", async () => {
      const { state } = await khatmaAt(6236, icons.next);
      assert.strictEqual(state.data[key], 1);
      assert.ok(messages().some((m) => /finished the Quran/.test(m)));
      assert.strictEqual(messages().pop(), khatma(1));
    });

    describe("jump", () => {
      const picks = () => fake.shown.filter((x) => x.kind === "pick");

      it("the notification has the jump button and no restart", async () => {
        await khatmaAt(5);
        assert.ok(icons.jump === "⤴" && !Object.values(icons).includes("↺"));
        assert.deepStrictEqual(fake.shown[0].items, khatmaButtons());
      });

      it("surah then ayah saves the global number, says old and new place, and shows the new ayah", async () => {
        const { state } = await khatmaAt(5, icons.jump, "Al-Baqarah", "255");
        const pick = fake.shown.find((x) => x.kind === "pick")!;
        assert.strictEqual(pick.message, "Jump to a surah (you are at Al-Fatihah 1:5)");
        assert.strictEqual(pick.items.length, 114);
        const ayat = picks()[1];
        assert.strictEqual(ayat.message, "Choose the ayah in Al-Baqarah (1 to 286). You are at 1:5");
        assert.strictEqual(ayat.items.length, 286);
        assert.strictEqual(ayat.matchOnDescription, true);
        assert.ok(ayat.choices![254].description!.length > 0);
        assert.strictEqual(state.data[key], ayahNumber(2, 255));
        assert.ok(messages().includes("Jumped to Al-Baqarah 2:255. You were at Al-Fatihah 1:5."));
        assert.strictEqual(messages().pop(), khatma(ayahNumber(2, 255)));
      });

      it("cancelling the surah or the ayah picker keeps the position and shows the ayah again", async () => {
        for (const answers of [[icons.jump, undefined], [icons.jump, "Al-Baqarah", undefined]]) {
          fake.reset();
          const { state } = await khatmaAt(5, ...answers);
          assert.strictEqual(state.data[key], 5);
          assert.deepStrictEqual(messages(), [khatma(5), khatma(5)]);
        }
      });
    });

    it("dismissing the notification keeps the ayah for the next interval and saves nothing", async () => {
      const { state } = await khatmaAt(5);
      assert.deepStrictEqual(messages(), [khatma(5)]);
      assert.strictEqual(state.data[key], 5);
    });

    it("a position that cannot be saved is logged and the flow continues", async () => {
      const s = start({ mode: "khatma", state: { [key]: 5 } });
      s.state.failNext();
      fake.answer(icons.next);
      s.show();
      await fake.settle();
      assert.ok(logs.some((l) => /could not save khatma position/.test(l)));
      assert.strictEqual(messages().pop(), khatma(6));
    });
  });

  describe("timer", () => {
    beforeEach(() => mock.timers.enable({ apis: ["setInterval", "Date"] }));

    it("shows a verse every interval, and not at all when the interval is 0", () => {
      start({ interval: 0 });
      mock.timers.tick(10 * minute);
      assert.strictEqual(messages().length, 0);
      start({ interval: 1 });
      mock.timers.tick(minute);
      assert.strictEqual(messages().length, 1);
    });

    it("skips ticks while a verse is still open, and shows a new one after three intervals", () => {
      start({ interval: 1 });
      fake.answer(neverAnswered());
      const counts: number[] = [];
      for (let i = 0; i < 5; i++) {
        mock.timers.tick(minute);
        counts.push(messages().length);
      }
      assert.deepStrictEqual(counts, [1, 1, 1, 1, 2]);
    });

    it("closing an older verse does not clear the guard of a newer one still open", async () => {
      const s = start({ interval: 1 });
      let closeA!: () => void;
      fake.answer(new Promise<undefined>((r) => (closeA = () => r(undefined))), neverAnswered());
      s.show(); // A
      mock.timers.tick(1000);
      s.show(); // B, still open
      closeA();
      await fake.settle();
      assert.strictEqual(messages().length, 2);
      mock.timers.tick(minute); // the interval fires while B is open
      assert.strictEqual(messages().length, 2);
    });

    it("follows the verseInterval setting without a restart", async () => {
      start({ interval: 0 });
      await fake.setConfig("verseInterval", 2);
      mock.timers.tick(2 * minute);
      assert.strictEqual(messages().length, 1);
      await fake.setConfig("verseInterval", 0);
      mock.timers.tick(10 * minute);
      assert.strictEqual(messages().length, 1);
    });

    it("dispose stops the timer", () => {
      start({ interval: 1 });
      notifiers[0].dispose();
      mock.timers.tick(5 * minute);
      assert.strictEqual(messages().length, 0);
    });
  });

  it("missing verse data is logged and shows nothing", () => {
    start({ extensionPath: mkdtempSync(path.join(tmpdir(), "quranradio-")) }).show();
    assert.strictEqual(fake.shown.length, 0);
    assert.ok(logs.length > 0);
  });
});
