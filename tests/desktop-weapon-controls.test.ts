import assert from "node:assert/strict";
import test from "node:test";
import {
  cycleDesktopWeaponSelection,
  normalizeDesktopWeaponSelection,
  resolveDesktopWeaponFire,
  shouldFireDesktopWeapon,
} from "../src/adapters/phaser/desktopWeaponControls";
import type { ArenaWeaponId } from "../src/core";

const roster = ["whip", "rail", "pulse", "shard"] as const;

function availability(...weaponIds: ArenaWeaponId[]) {
  const available = new Set(weaponIds);
  return (weaponId: ArenaWeaponId) => available.has(weaponId);
}

test("mouse wheel cycles only through collected desktop weapons and wraps", () => {
  const available = availability("whip", "pulse");

  assert.equal(
    cycleDesktopWeaponSelection("whip", 1, roster, available),
    "pulse",
  );
  assert.equal(
    cycleDesktopWeaponSelection("pulse", 1, roster, available),
    "whip",
  );
  assert.equal(
    cycleDesktopWeaponSelection("whip", -1, roster, available),
    "pulse",
  );
});

test("pickups do not auto-switch, while empty selections fall back to Arc Lash", () => {
  assert.equal(
    normalizeDesktopWeaponSelection(
      "whip",
      roster,
      availability("whip", "pulse"),
    ),
    "whip",
  );
  assert.equal(
    normalizeDesktopWeaponSelection(
      "pulse",
      roster,
      availability("whip"),
    ),
    "whip",
  );
});

test("weapon keys select a collected weapon without firing it", () => {
  assert.deepEqual(
    resolveDesktopWeaponFire({
      selectedWeaponId: "whip",
      roster,
      available: availability("whip", "pulse"),
      selectKeys: [{ weaponId: "pulse", held: true, wasHeld: false }],
      pointerHeld: false,
      pointerWasHeld: false,
    }),
    { selectedWeaponId: "pulse", fireWeaponId: null },
  );

  // Holding the key keeps firing off as well.
  assert.deepEqual(
    resolveDesktopWeaponFire({
      selectedWeaponId: "pulse",
      roster,
      available: availability("whip", "pulse"),
      selectKeys: [{ weaponId: "pulse", held: true, wasHeld: true }],
      pointerHeld: false,
      pointerWasHeld: false,
    }),
    { selectedWeaponId: "pulse", fireWeaponId: null },
  );
});

test("a weapon key for an empty or missing weapon keeps the current selection", () => {
  assert.deepEqual(
    resolveDesktopWeaponFire({
      selectedWeaponId: "whip",
      roster,
      available: availability("whip"),
      selectKeys: [
        { weaponId: "pulse", held: true, wasHeld: false },
        { weaponId: "rocket", held: true, wasHeld: false },
      ],
      pointerHeld: false,
      pointerWasHeld: false,
    }),
    { selectedWeaponId: "whip", fireWeaponId: null },
  );
});

test("a weapon picked by key fires with the next left click", () => {
  const available = availability("whip", "rail", "pulse");
  // The mouse is still held from the Arc Lash: the Railgun waits for a click.
  assert.deepEqual(
    resolveDesktopWeaponFire({
      selectedWeaponId: "whip",
      roster,
      available,
      selectKeys: [{ weaponId: "rail", held: true, wasHeld: false }],
      pointerHeld: true,
      pointerWasHeld: true,
    }),
    { selectedWeaponId: "rail", fireWeaponId: null },
  );
  assert.deepEqual(
    resolveDesktopWeaponFire({
      selectedWeaponId: "rail",
      roster,
      available,
      selectKeys: [{ weaponId: "rail", held: false, wasHeld: true }],
      pointerHeld: true,
      pointerWasHeld: false,
    }),
    { selectedWeaponId: "rail", fireWeaponId: "rail" },
  );
  // Key and click in the same frame fire the newly picked weapon.
  assert.deepEqual(
    resolveDesktopWeaponFire({
      selectedWeaponId: "whip",
      roster,
      available,
      selectKeys: [{ weaponId: "pulse", held: true, wasHeld: false }],
      pointerHeld: true,
      pointerWasHeld: false,
    }),
    { selectedWeaponId: "pulse", fireWeaponId: "pulse" },
  );
});

test("left click repeats automatic weapons but not semi-automatic weapons", () => {
  assert.equal(shouldFireDesktopWeapon("pulse", true, true), true);
  assert.equal(shouldFireDesktopWeapon("shard", true, true), true);
  assert.equal(shouldFireDesktopWeapon("rail", true, true), false);
  assert.equal(shouldFireDesktopWeapon("rail", true, false), true);

  assert.deepEqual(
    resolveDesktopWeaponFire({
      selectedWeaponId: "pulse",
      roster,
      available: availability("whip", "pulse"),
      selectKeys: [],
      pointerHeld: true,
      pointerWasHeld: true,
    }),
    { selectedWeaponId: "pulse", fireWeaponId: "pulse" },
  );
});
