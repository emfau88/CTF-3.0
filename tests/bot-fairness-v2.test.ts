import assert from "node:assert/strict";
import test from "node:test";
import {
  ARENA_WEAPON_CATALOG,
  BOT_DIFFICULTY_PROFILES,
  BOT_DIFFICULTY_PROFILES_V2,
  createActorState,
  createEmptyWorldState,
  createWorldSnapshot,
  setWeaponCooldown,
  TdmBotCombatController,
  weaponCooldown,
  type ActorState,
  type ArenaWeaponId,
  type BotDifficultyProfile,
  type WorldState,
} from "../src/core";

const FRAME_MS = 16;

function createDuelWorld(distance: number): {
  readonly world: WorldState;
  readonly bot: ActorState;
  readonly target: ActorState;
} {
  const world = createEmptyWorldState("team-deathmatch");
  world.geometry = {
    bounds: { minX: 0, minY: 0, maxX: 1_200, maxY: 600 },
    solids: [],
    gaps: [],
  };
  world.map = {
    id: "fairness-test",
    displayName: "Fairness Test",
    weaponRoster: ["whip", "pulse", "shard"],
  };
  const bot = createActorState({
    id: "fairness-bot",
    kind: "bot",
    teamId: "red",
    position: { x: 300, y: 300 },
    radius: 16,
  });
  const target = createActorState({
    id: "fairness-target",
    kind: "player",
    teamId: "blue",
    position: { x: 300 + distance, y: 300 },
    radius: 16,
  });
  bot.weapons.pulseAmmo = 54;
  bot.weapons.shardAmmo = 54;
  world.actors.push(bot, target);
  return { world, bot, target };
}

/** Runs the combat controller and applies the cooldowns its shots would cause. */
function recordShots(
  profile: BotDifficultyProfile,
  durationMs: number,
  options: { readonly empty?: { readonly weaponId: "pulse" | "shard"; readonly atMs: number } } = {},
): { readonly weaponId: ArenaWeaponId; readonly timeMs: number }[] {
  const { world, bot, target } = createDuelWorld(300);
  const combat = new TdmBotCombatController(undefined, profile);
  const shots: { weaponId: ArenaWeaponId; timeMs: number }[] = [];
  for (let timeMs = FRAME_MS; timeMs <= durationMs; timeMs += FRAME_MS) {
    if (options.empty && timeMs >= options.empty.atMs) {
      if (options.empty.weaponId === "pulse") bot.weapons.pulseAmmo = 0;
      else bot.weapons.shardAmmo = 0;
    }
    for (const weaponId of ["whip", "pulse", "shard"] as const) {
      setWeaponCooldown(
        bot.weapons,
        weaponId,
        Math.max(0, weaponCooldown(bot.weapons, weaponId) - FRAME_MS),
      );
    }
    world.timeMs = timeMs;
    const action = combat.readAction(bot, target, createWorldSnapshot(world), FRAME_MS);
    const weaponId = (action?.payload as { weaponId?: ArenaWeaponId } | undefined)?.weaponId;
    if (!weaponId) continue;
    shots.push({ weaponId, timeMs });
    setWeaponCooldown(bot.weapons, weaponId, ARENA_WEAPON_CATALOG[weaponId].cooldownMs);
  }
  return shots;
}

test("legacy bots interleave pulse and shard; v2 bots hold one weapon", () => {
  const legacy = recordShots(BOT_DIFFICULTY_PROFILES.normal, 3_000);
  assert.ok(new Set(legacy.map((shot) => shot.weaponId)).size > 1);

  for (const id of ["casual", "normal", "strong"] as const) {
    const profile = BOT_DIFFICULTY_PROFILES_V2[id];
    const shots = recordShots(profile, 3_000);
    assert.ok(shots.length > 5, `${id} fires`);
    assert.equal(new Set(shots.map((shot) => shot.weaponId)).size, 1, `${id} keeps one weapon`);
    // Its cadence is that one weapon's cadence, not the sum of two.
    const gaps = shots.slice(1).map((shot, index) => shot.timeMs - shots[index]!.timeMs);
    const cooldown = ARENA_WEAPON_CATALOG[shots[0]!.weaponId].cooldownMs;
    assert.ok(gaps.every((gap) => gap >= cooldown), `${id} never fires faster than its weapon`);
  }
});

test("v2 bots switch at once when the held weapon becomes unusable", () => {
  for (const id of ["casual", "normal", "strong"] as const) {
    const profile = BOT_DIFFICULTY_PROFILES_V2[id];
    const held = recordShots(profile, 1_000)[0]!.weaponId;
    assert.ok(held === "pulse" || held === "shard");
    const emptyAtMs = 1_000;
    const shots = recordShots(profile, 2_500, { empty: { weaponId: held, atMs: emptyAtMs } });
    const afterEmpty = shots.filter((shot) => shot.timeMs >= emptyAtMs);
    assert.ok(afterEmpty.length > 0, `${id} keeps fighting`);
    assert.ok(afterEmpty.every((shot) => shot.weaponId !== held), `${id} drops the empty weapon`);
    // The switch does not wait for the hold time.
    assert.ok(
      afterEmpty[0]!.timeMs - emptyAtMs < profile.fairness!.weaponHoldMinMs,
      `${id} switches before the hold time ends`,
    );
  }
});
