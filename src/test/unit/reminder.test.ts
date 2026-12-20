import * as assert from "assert";
import { mock } from "node:test";
import { fake } from "./helpers/fakeVscode";
import * as player from "../../player";
import { reminderDelayMs, startReminder } from "../../reminder";

const hour = 60 * 60 * 1000;
const reminders = () => fake.shown.filter((s) => s.message.includes("Have you listened to Quran today?"));

const neverAnswered = () => new Promise<never>(() => undefined); // a notification the user leaves open

describe("reminder", () => {
  beforeEach(() => {
    fake.reset();
    mock.timers.enable({ apis: ["setInterval", "Date"] });
  });
  afterEach(() => {
    mock.timers.reset();
    mock.restoreAll();
  });

  it("shows the reminder every N hours", () => {
    fake.presetConfig("reminderInterval", 2);
    const reminder = startReminder();
    mock.timers.tick(hour);
    assert.strictEqual(reminders().length, 0);
    mock.timers.tick(hour);
    assert.strictEqual(reminders().length, 1);
    reminder.dispose();
  });

  it("follows the setting without a restart, and 0 turns it off", async () => {
    const reminder = startReminder();
    mock.timers.tick(5 * hour);
    assert.strictEqual(reminders().length, 0, "off by default");
    await fake.setConfig("reminderInterval", 1);
    mock.timers.tick(hour);
    assert.strictEqual(reminders().length, 1);
    await fake.setConfig("reminderInterval", 0);
    mock.timers.tick(5 * hour);
    assert.strictEqual(reminders().length, 1);
    reminder.dispose();
  });

  it("dispose stops it", () => {
    fake.presetConfig("reminderInterval", 1);
    startReminder().dispose();
    mock.timers.tick(3 * hour);
    assert.strictEqual(reminders().length, 0);
  });

  it("skips ticks while a reminder is open, and shows a new one after it is dismissed", async () => {
    fake.presetConfig("reminderInterval", 1);
    fake.answer(neverAnswered(), undefined);
    const reminder = startReminder();
    mock.timers.tick(hour);
    mock.timers.tick(hour);
    assert.strictEqual(reminders().length, 1);
    reminder.dispose();

    fake.reset();
    fake.presetConfig("reminderInterval", 1);
    const second = startReminder();
    mock.timers.tick(hour); // answered at once (dismissed)
    await Promise.resolve();
    await Promise.resolve();
    mock.timers.tick(hour);
    assert.strictEqual(reminders().length, 2);
    second.dispose();
  });

  it("replaces an unanswered reminder after three intervals", () => {
    fake.presetConfig("reminderInterval", 1);
    fake.answer(neverAnswered());
    const reminder = startReminder();
    const counts: number[] = [];
    for (let i = 0; i < 5; i++) {
      mock.timers.tick(hour);
      counts.push(reminders().length);
    }
    assert.deepStrictEqual(counts, [1, 1, 1, 1, 2]);
    reminder.dispose();
  });

  it("stays quiet while the radio is playing and comes back after it stops", () => {
    fake.presetConfig("reminderInterval", 1);
    const playing = mock.method(player, "isPlaying", () => true);
    const reminder = startReminder();
    mock.timers.tick(2 * hour);
    assert.strictEqual(reminders().length, 0);
    playing.mock.mockImplementation(() => false);
    mock.timers.tick(hour);
    assert.strictEqual(reminders().length, 1);
    reminder.dispose();
  });
});

describe("reminderDelayMs", () => {
  it("converts hours to milliseconds and clamps what a timer cannot hold", () => {
    assert.strictEqual(reminderDelayMs(1), hour);
    assert.strictEqual(reminderDelayMs(0.5), hour / 2);
    assert.strictEqual(reminderDelayMs(1000), 2 ** 31 - 1);
  });
});
