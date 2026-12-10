import assert from "node:assert/strict";
import test from "node:test";
import {
  ARENA_WEAPON_CATALOG,
  createTeamDeathmatchWorldState,
  GameplayCoreRuntime,
  HELIX_CANOPY_V2,
  TeamDeathmatchMode,
  type ArenaWeaponId,
} from "../src/core";
import { createQualifierWorld, QUALIFIER_TDM_CONFIG } from "../src/qualifier";
import { resolveDesktopWeaponFire } from
  "../src/adapters/phaser/desktopWeaponControls";

function pulseShotTimes(qualifier: boolean, directKey: boolean, deltaMs: number) {
  let remainingAmmo = 0;
  let roster: readonly ArenaWeaponId[] = [];
  const runtime = new GameplayCoreRuntime({
    mode: new TeamDeathmatchMode(qualifier ? QUALIFIER_TDM_CONFIG : undefined),
    humanActorIds: ["blue-player"],
    createWorld: () => {
      const world = qualifier
        ? createQualifierWorld(HELIX_CANOPY_V2, { blue: 2, red: 2 })
        : createTeamDeathmatchWorldState(HELIX_CANOPY_V2, { teamSizes: { blue: 2, red: 2 } });
      // Identical isolated firing conditions: no refills or bot inputs.
      world.pickups = [];
      const player = world.actors.find((actor) => actor.id === "blue-player")!;
      player.position = { x: 675, y: 700 };
      player.weapons.pulseAmmo = ARENA_WEAPON_CATALOG.pulse.maxAmmo!;
      roster = world.map!.weaponRoster;
      return world;
    },
  });
  runtime.initialize();
  const shotTimes: number[] = [];
  for (let frame = 1; frame * deltaMs <= 1_000; frame++) {
    const fire = resolveDesktopWeaponFire({
      selectedWeaponId: "pulse", roster,
      available: (id) => id === "pulse" || id === "whip",
      directTriggers: directKey
        ? [{ weaponId: "pulse", held: true, wasHeld: frame > 1 }]
        : [],
      pointerHeld: !directKey, pointerWasHeld: frame > 1 && !directKey,
    });
    const result = runtime.advance({
      sequence: frame, timeMs: frame * deltaMs, deltaMs,
      actions: fire.fireWeaponId ? [{
        action: "fireWeapon", phase: "pressed", actorId: "blue-player",
        direction: { x: 0, y: 1 }, payload: { weaponId: fire.fireWeaponId },
      }] : [],
    });
    for (const event of result.events) {
      if (event.type === "weapon.pulseFired") shotTimes.push(event.timeMs);
    }
    remainingAmmo = result.snapshot.actors.find((actor) => actor.id === "blue-player")!
      .weapons.pulseAmmo;
  }
  return { shotTimes, remainingAmmo };
}

test("Qualifier and regular Helix use the same Pulse cadence for held mouse and R", () => {
  assert.equal(ARENA_WEAPON_CATALOG.pulse.cooldownMs, 160);
  for (const deltaMs of [10, 16, 33]) {
    const reference = pulseShotTimes(false, false, deltaMs);
    assert.ok(reference.shotTimes.length >= 6);
    for (const qualifier of [false, true]) {
      for (const directKey of [false, true]) {
        assert.deepEqual(pulseShotTimes(qualifier, directKey, deltaMs), reference);
      }
    }
    for (let index = 1; index < reference.shotTimes.length; index++) {
      const interval = reference.shotTimes[index]! - reference.shotTimes[index - 1]!;
      assert.ok(interval >= 160 && interval < 160 + deltaMs);
    }
    assert.equal(reference.remainingAmmo, 54 - reference.shotTimes.length);
  }
});
