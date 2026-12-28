import * as assert from "assert";
import { EventEmitter } from "events";
import https = require("https"); // not `import * as`: that copy has getters and cannot be stubbed
import { categories, liveStations, reciters, surahs } from "../../catalog";
import * as config from "../../config";
import * as player from "../../player";
import { currentSourceName, changeRadio, onSourceChange, playAyah, playStream, restoreSource, stopStream } from "../../radio";
import { fake } from "./helpers/fakeVscode";
import { stubExports } from "./helpers/stub";

interface PlayCall {
  command: string;
  args: string[];
  overlay: boolean;
  events: player.PlayerEvents;
}

/** World state the stubs read: set it per test. `play` records into `calls`. */
const world = { online: true, audible: true, installed: true, playing: false, canSuspend: true, suspended: false, calls: [] as PlayCall[], resumed: 0, stopped: 0, requested: [] as string[] };

function fakeGet(url: string, a: unknown, b?: unknown) {
  world.requested.push(url);
  const cb = (typeof a === "function" ? a : b) as (res: unknown) => void;
  const probe = typeof a !== "function";
  const req = Object.assign(new EventEmitter(), { setTimeout: () => req, destroy: () => undefined });
  setImmediate(() => {
    if (!world.online) {
      req.emit("error", new Error("offline"));
    } else {
      // eslint-disable-next-line @typescript-eslint/naming-convention -- a real HTTP header name
      cb({ statusCode: probe && !world.audible ? 416 : 200, headers: { "content-type": "audio/mpeg" }, destroy: () => undefined });
    }
  });
  return req;
}

const vlc = { name: "VLC", args: (url: string) => [url] };
const stubs = () => [
  stubExports(https, { get: fakeGet }),
  stubExports(config, { getPlayer: () => (world.installed ? { player: vlc, command: "/bin/vlc" } : undefined) }),
  stubExports(player, {
    play: (command: string, args: string[], events: player.PlayerEvents, overlay = false) => {
      if (world.playing && !overlay) {
        world.stopped++; // the real play() stops the current player first
      }
      world.calls.push({ command, args, events, overlay });
      world.playing = true;
      return {};
    },
    stop: () => {
      world.stopped++;
      world.playing = false;
    },
    isPlaying: () => world.playing,
    isSuspended: () => world.suspended,
    suspend: () => {
      if (!world.playing || !world.canSuspend) {
        return false;
      }
      world.playing = false;
      world.suspended = true;
      return true;
    },
    resume: () => {
      world.resumed++;
      world.playing = true;
      world.suspended = false;
      return true;
    },
  }),
];

const messages = (kind: string) => fake.shown.filter((s) => s.kind === kind).map((s) => s.message);
const alafasy = reciters()[0];

describe("radio flows", () => {
  let restore: (() => void)[] = [];
  beforeEach(() => {
    fake.reset();
    Object.assign(world, { online: true, audible: true, installed: true, playing: false, canSuspend: true, suspended: false, calls: [], resumed: 0, stopped: 0, requested: [] });
    restore = stubs();
  });
  afterEach(() => restore.forEach((r) => r()));

  describe("play", () => {
    it("probes the live radio itself and never contacts a connectivity-check site", async () => {
      await playStream();
      assert.strictEqual(world.calls.length, 1);
      assert.deepStrictEqual(world.requested, ["https://qurango.net/radio/tarateel"]);
      assert.ok(!world.requested.some((u) => u.includes("detectportal")));
    });

    it("an unreachable live radio shows one error and starts nothing", async () => {
      world.online = false;
      await playStream();
      assert.deepStrictEqual(messages("error"), [`Quran Radio: can't reach "${currentSourceName()}". Check your internet connection, or pick another radio or reciter.`]);
      assert.strictEqual(world.calls.length, 0);
    });

    it("Stop while connecting cancels the start", async () => {
      const started = playStream();
      await stopStream();
      await started;
      assert.strictEqual(world.calls.length, 0);
      assert.deepStrictEqual(messages("error"), []);
    });

    it("a second Play replaces the first, so only one player starts", async () => {
      await Promise.all([playStream(), playStream()]);
      assert.strictEqual(world.calls.length, 1);
    });

    it("with no player installed tells the user what to install", async () => {
      world.installed = false;
      await playStream();
      assert.ok(/no supported media player found/.test(messages("error")[0]));
      assert.strictEqual(world.calls.length, 0);
    });

    it("a player that fails to start shows an error naming it", async () => {
      await playStream();
      world.calls[0].events.onError(new Error("ENOENT"));
      assert.ok(/could not start VLC at "\/bin\/vlc" \(ENOENT\)/.test(messages("error")[0]));
    });

    it("a recorded surah nobody serves shows an error instead of playing", async () => {
      fake.answer(categories.recited, alafasy.name, surahs[0]);
      world.audible = false;
      await changeRadio();
      assert.strictEqual(world.calls.length, 0);
      assert.ok(/can't reach/.test(messages("error")[0]));
    });
  });

  describe("change radio", () => {
    const cancelled: [string, unknown[]][] = [
      ["category picker", [undefined]],
      ["reciter picker", [categories.recited, undefined]],
      ["surah picker", [categories.recited, alafasy.name, undefined]],
    ];
    for (const [where, answers] of cancelled) {
      it(`cancelling the ${where} changes nothing`, async () => {
        const before = currentSourceName();
        fake.answer(...answers);
        await changeRadio();
        assert.deepStrictEqual(fake.shown.filter((s) => s.kind !== "pick"), []);
        assert.strictEqual(world.calls.length, 0);
        assert.strictEqual(currentSourceName(), before);
      });
    }

    it("a live radio becomes the source, is announced, and plays", async () => {
      const live = liveStations()[0];
      let changes = 0;
      const sub = onSourceChange(() => changes++);
      fake.answer(categories.live, live.name);
      await changeRadio();
      sub.dispose();
      assert.strictEqual(currentSourceName(), live.name);
      assert.strictEqual(changes, 1);
      assert.deepStrictEqual(messages("info"), [`Current radio is: ${live.name}`]);
      assert.deepStrictEqual(world.calls.map((c) => c.args), [[live.url]]);
    });

    it("changing radio while playing replaces the player: the old one is stopped by play, one is left running", async () => {
      await playStream();
      fake.answer(categories.live, liveStations()[1].name);
      await changeRadio();
      assert.strictEqual(world.calls.length, 2);
      assert.strictEqual(world.stopped, 1);
      assert.strictEqual(world.playing, true);
      assert.deepStrictEqual(world.calls[1].args, [liveStations()[1].url]);
    });

    it("changing radio while a start is still connecting supersedes it", async () => {
      const pending = playStream();
      fake.answer(categories.live, liveStations()[1].name);
      await changeRadio();
      await pending;
      assert.deepStrictEqual(world.calls.map((c) => c.args), [[liveStations()[1].url]]);
    });

    it("a reciter and surah play that surah and name it", async () => {
      fake.answer(categories.recited, alafasy.name, surahs[0]);
      await changeRadio();
      assert.strictEqual(currentSourceName(), `${alafasy.name} (surah 1)`);
      assert.deepStrictEqual(world.calls.map((c) => c.args), [[alafasy.url(1)]]);
    });
  });

  describe("remembering the pick", () => {
    const asMemento = (state: ReturnType<typeof fake.globalState>) => state as unknown as Parameters<typeof restoreSource>[0];
    const defaultName = "Amazing short Recitations";
    const key = "quranradio.source";

    it("a live pick is saved by station name only", async () => {
      const state = fake.globalState();
      restoreSource(asMemento(state));
      fake.answer(categories.live, liveStations()[0].name);
      await changeRadio();
      assert.deepStrictEqual(state.data[key], { station: liveStations()[0].name });
    });

    it("a reciter pick is saved with its surah", async () => {
      const state = fake.globalState();
      restoreSource(asMemento(state));
      fake.answer(categories.recited, alafasy.name, surahs[17]);
      await changeRadio();
      assert.deepStrictEqual(state.data[key], { station: alafasy.name, surah: 18 });
    });

    it("cancelling saves nothing, and a failed save does not break the pick", async () => {
      const state = fake.globalState();
      restoreSource(asMemento(state));
      fake.answer(undefined);
      await changeRadio();
      assert.deepStrictEqual(state.data, {});
      state.failNext();
      fake.answer(categories.live, liveStations()[0].name);
      await changeRadio();
      assert.strictEqual(currentSourceName(), liveStations()[0].name);
    });

    it("disposing what restoreSource returns releases the change emitter, and later picks still work", async () => {
      let changes = 0;
      onSourceChange(() => changes++);
      restoreSource(asMemento(fake.globalState())).dispose();
      fake.answer(categories.live, liveStations()[0].name);
      await changeRadio();
      assert.strictEqual(changes, 1, "only the restore fired it; the disposed emitter drops the listener");
      assert.strictEqual(currentSourceName(), liveStations()[0].name);
    });

    it("a saved live radio is restored, announced to the status bar and is what Play plays", async () => {
      const live = liveStations()[1];
      let changes = 0;
      const sub = onSourceChange(() => changes++);
      restoreSource(asMemento(fake.globalState({ [key]: { station: live.name } })));
      sub.dispose();
      assert.strictEqual(changes, 1);
      assert.strictEqual(currentSourceName(), live.name);
      await playStream();
      assert.deepStrictEqual(world.calls.map((c) => c.args), [[live.url]]);
    });

    it("a saved reciter and surah are restored and played", async () => {
      restoreSource(asMemento(fake.globalState({ [key]: { station: alafasy.name, surah: 36 } })));
      assert.strictEqual(currentSourceName(), `${alafasy.name} (surah 36)`);
      await playStream();
      assert.deepStrictEqual(world.calls.map((c) => c.args), [[alafasy.url(36)]]);
    });

    const bad: [string, unknown][] = [
      ["nothing saved", undefined],
      ["an unknown station", { station: "Removed Station", surah: 1 }],
      ["a reciter without a surah", { station: alafasy.name }],
      ["surah 0", { station: alafasy.name, surah: 0 }],
      ["surah 115", { station: alafasy.name, surah: 115 }],
      ["a fractional surah", { station: alafasy.name, surah: 1.5 }],
      ["a surah as text", { station: alafasy.name, surah: "2" }],
      ["a string", "garbage"],
      ["a number", 42],
      ["null", null],
    ];
    for (const [what, value] of bad) {
      it(`${what} keeps the default`, () => {
        restoreSource(asMemento(fake.globalState({ [key]: { station: liveStations()[1].name } })));
        restoreSource(asMemento(fake.globalState({ [key]: value })));
        assert.strictEqual(currentSourceName(), defaultName);
      });
    }

    it("a state that throws on read keeps the default", () => {
      restoreSource({ get: () => { throw new Error("broken"); }, update: () => Promise.resolve() } as never);
      assert.strictEqual(currentSourceName(), defaultName);
    });
  });

  describe("playAyah (a verse over the radio)", () => {
    beforeEach(async () => {
      fake.answer(categories.live, liveStations()[0].name);
      await changeRadio(); // a known source, playing
      fake.reset();
      world.calls = [];
    });

    it("pauses the radio, says so, and plays the verse as an overlay", async () => {
      await playAyah(1);
      assert.ok(/paused while this verse plays/.test(messages("info")[0]));
      assert.deepStrictEqual(world.calls.map((c) => [c.args.length, c.overlay]), [[1, true]]);
      assert.ok(world.calls[0].args[0].includes("/1.mp3"));
    });

    it("when the radio cannot be paused, 'Keep playing' changes nothing", async () => {
      world.canSuspend = false;
      fake.answer("Keep playing");
      await playAyah(1);
      assert.strictEqual(world.calls.length, 0);
      assert.strictEqual(world.stopped, 0, "nothing was stopped");
    });

    it("when the radio cannot be paused, 'Stop and listen' plays the verse", async () => {
      world.canSuspend = false;
      fake.answer("Stop and listen");
      await playAyah(1);
      assert.strictEqual(world.calls.length, 1);
    });

    it("a verse that never starts puts the radio back, paused or not", async () => {
      const name = currentSourceName();
      world.audible = false; // the CDN serves nothing: the player never starts
      await playAyah(1);
      assert.strictEqual(world.calls.length, 0);
      assert.strictEqual(world.resumed, 1, "radio resumed");
      assert.strictEqual(world.suspended, false);
      assert.strictEqual(currentSourceName(), name);
    });

    it("when the verse ends, Play afterwards replays the previous source, not the ayah", async () => {
      const name = currentSourceName();
      await playAyah(1);
      assert.ok(/ayah 1\)/.test(currentSourceName()));
      world.calls[0].events.onEnd?.();
      assert.strictEqual(currentSourceName(), name);
    });
  });
});
