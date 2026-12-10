import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_LAB_SETTINGS,
  describeLabSettings,
  isLabActive,
  LAB_SETTINGS_STORAGE_KEY,
  loadLabSettings,
  parseLabParam,
} from "../src/labSettings";

function memoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  };
}

test("lab param parsing keeps the public default unless a switch is set", () => {
  assert.deepEqual(parseLabParam(""), DEFAULT_LAB_SETTINGS);
  assert.deepEqual(parseLabParam("unknown"), DEFAULT_LAB_SETTINGS);
  assert.deepEqual(parseLabParam("bots-v2"), { botRules: "v2", telemetry: false });
  assert.deepEqual(parseLabParam(" Telemetry , BOTS-V2 "), { botRules: "v2", telemetry: true });
  assert.deepEqual(parseLabParam("bots-v2,off"), DEFAULT_LAB_SETTINGS);
  assert.equal(isLabActive(DEFAULT_LAB_SETTINGS), false);
  assert.equal(isLabActive({ botRules: "legacy", telemetry: true }), true);
});

test("lab settings persist from the URL and survive navigation without it", () => {
  const storage = memoryStorage();
  assert.deepEqual(loadLabSettings("?v2=1&lab=bots-v2,telemetry", storage), {
    botRules: "v2",
    telemetry: true,
  });
  assert.equal(storage.values.get(LAB_SETTINGS_STORAGE_KEY), "bots-v2,telemetry");
  assert.deepEqual(loadLabSettings("?v2=1&mode=tdm", storage), {
    botRules: "v2",
    telemetry: true,
  });
  assert.deepEqual(loadLabSettings("?lab=off", storage), DEFAULT_LAB_SETTINGS);
  assert.equal(storage.values.has(LAB_SETTINGS_STORAGE_KEY), false);
  assert.deepEqual(loadLabSettings("", storage), DEFAULT_LAB_SETTINGS);
});

test("lab settings fall back to defaults when storage is unavailable", () => {
  const failing = {
    getItem: () => { throw new Error("blocked"); },
    setItem: () => { throw new Error("blocked"); },
    removeItem: () => { throw new Error("blocked"); },
  };
  assert.deepEqual(loadLabSettings("", failing), DEFAULT_LAB_SETTINGS);
  assert.deepEqual(loadLabSettings("?lab=bots-v2", failing), { botRules: "v2", telemetry: false });
  assert.deepEqual(loadLabSettings("", null), DEFAULT_LAB_SETTINGS);
});

test("lab badge text names the active variant", () => {
  assert.equal(describeLabSettings({ botRules: "v2", telemetry: true }), "LAB · Bots v2 · Telemetry");
  assert.equal(describeLabSettings({ botRules: "legacy", telemetry: true }), "LAB · Bots legacy · Telemetry");
});
