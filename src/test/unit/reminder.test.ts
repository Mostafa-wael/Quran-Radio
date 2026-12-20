import * as assert from "assert";
import { mock } from "node:test";
import { fake } from "./helpers/fakeVscode";
import { startReminder } from "../../reminder";

const hour = 60 * 60 * 1000;
const reminders = () => fake.shown.filter((s) => s.message.includes("Have you listened to Quran today?"));

describe("reminder", () => {
  beforeEach(() => {
    fake.reset();
    mock.timers.enable({ apis: ["setInterval"] });
  });
  afterEach(() => mock.timers.reset());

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
});
