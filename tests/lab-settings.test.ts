import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_LAB_SETTINGS,
  describeLabSettings,
  isLabActive,
  LAB_SETTINGS_STORAGE_KEY,
  loadLabSettings,
  parseLabParam,
  resolveLabBotRules,
} from "../src/labSettings";
import {
  BLIND_TEST_SEQUENCE,
  completeBlindTestMatch,
  currentBlindTestSlot,
  LAB_BLIND_TEST_STORAGE_KEY,
  loadBlindTest,
  parseBlindTestState,
} from "../src/labBlindTest";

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
  assert.deepEqual(parseLabParam("bots-v2"), { botRules: "v2", telemetry: false, blind: false });
  assert.deepEqual(parseLabParam(" Telemetry , BOTS-V2 "), { botRules: "v2", telemetry: true, blind: false });
  assert.deepEqual(parseLabParam("bots-v2,off"), DEFAULT_LAB_SETTINGS);
  assert.equal(isLabActive(DEFAULT_LAB_SETTINGS), false);
  assert.equal(isLabActive({ botRules: "legacy", telemetry: true, blind: false }), true);
});

test("lab settings persist from the URL and survive navigation without it", () => {
  const storage = memoryStorage();
  assert.deepEqual(loadLabSettings("?v2=1&lab=bots-v2,telemetry", storage), {
    botRules: "v2",
    telemetry: true,
    blind: false,
  });
  assert.equal(storage.values.get(LAB_SETTINGS_STORAGE_KEY), "bots-v2,telemetry");
  assert.deepEqual(loadLabSettings("?v2=1&mode=tdm", storage), {
    botRules: "v2",
    telemetry: true,
    blind: false,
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
  assert.deepEqual(loadLabSettings("?lab=bots-v2", failing), { botRules: "v2", telemetry: false, blind: false });
  assert.deepEqual(loadLabSettings("", null), DEFAULT_LAB_SETTINGS);
});

test("lab badge text names the active variant", () => {
  assert.equal(describeLabSettings({ botRules: "v2", telemetry: true, blind: false }), "LAB · Bots v2 · Telemetry");
  assert.equal(describeLabSettings({ botRules: "legacy", telemetry: true, blind: false }), "LAB · Bots legacy · Telemetry");
});

test("blind mode hides the rule set and follows the A-B-B-A-B-A sequence", () => {
  const storage = memoryStorage();
  const settings = loadLabSettings("?lab=blind,telemetry", storage);
  assert.deepEqual(settings, { botRules: "legacy", telemetry: true, blind: true });
  assert.equal(storage.values.get(LAB_SETTINGS_STORAGE_KEY), "telemetry,blind");

  let state = loadBlindTest(storage, () => 0.9, new Date("2026-12-10T12:00:00Z"));
  assert.deepEqual(state.assignment, { A: "v2", B: "legacy" });
  assert.equal(state.runId, "blind-2026-12-10T12-00-00-000Z");
  // A stored run is reused, independent of the random source.
  assert.deepEqual(loadBlindTest(storage, () => 0.1), state);

  const played: string[] = [];
  for (let match = 1; match <= BLIND_TEST_SEQUENCE.length; match += 1) {
    const slot = currentBlindTestSlot(state);
    assert.ok(slot);
    assert.equal(slot.matchNumber, match);
    assert.equal(resolveLabBotRules(settings, slot), state.assignment[slot.label]);
    assert.equal(
      describeLabSettings(settings, slot),
      `LAB · Blindtest · Variante ${slot.label} · Match ${match}/6 · Telemetry`,
    );
    played.push(slot.label);
    state = completeBlindTestMatch(storage, state);
  }
  assert.deepEqual(played, ["A", "B", "B", "A", "B", "A"]);
  assert.equal(currentBlindTestSlot(state), null);
  assert.equal(resolveLabBotRules(settings, null), "legacy");
  assert.equal(describeLabSettings(settings, null), "LAB · Blindtest abgeschlossen · Telemetry");
  assert.equal(parseBlindTestState(storage.values.get(LAB_BLIND_TEST_STORAGE_KEY) ?? null)?.completedMatches, 6);
});

test("a lab URL without blind ends the blind run; invalid stored runs restart", () => {
  const storage = memoryStorage();
  loadLabSettings("?lab=blind", storage);
  loadBlindTest(storage, () => 0.1);
  assert.equal(storage.values.has(LAB_BLIND_TEST_STORAGE_KEY), true);
  loadLabSettings("?lab=blind", storage);
  assert.equal(storage.values.has(LAB_BLIND_TEST_STORAGE_KEY), true);
  loadLabSettings("?lab=bots-v2", storage);
  assert.equal(storage.values.has(LAB_BLIND_TEST_STORAGE_KEY), false);

  assert.equal(parseBlindTestState("{"), null);
  assert.equal(parseBlindTestState(JSON.stringify({
    version: 1, runId: "x", assignment: { A: "v2", B: "v2" }, completedMatches: 0,
  })), null);
  storage.values.set(LAB_BLIND_TEST_STORAGE_KEY, "not json");
  assert.deepEqual(loadBlindTest(storage, () => 0.1).assignment, { A: "legacy", B: "v2" });
});
