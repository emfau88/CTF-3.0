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
  BotProjectileMemory,
  createBotPersonality,
  planLocalBotSteering,
  projectileThreatens,
  type ActorState,
  type ArenaWeaponId,
  type BotDifficultyProfile,
  type BotFairnessTuning,
  type ProjectileState,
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

function projectile(
  id: string,
  position: { x: number; y: number },
  velocity: { x: number; y: number },
  extra: Partial<ProjectileState> = {},
): ProjectileState {
  return {
    id,
    ownerActorId: "fairness-target",
    teamId: "blue",
    weaponId: "pulse",
    position,
    velocity,
    damage: 10,
    radius: 6,
    remainingLifetimeMs: 1_000,
    remainingRange: 640,
    lifeState: "active",
    ...extra,
  } as ProjectileState;
}

test("v2 hit prediction ignores projectiles that would miss", () => {
  const { bot } = createDuelWorld(300);
  // Straight at the bot from 150 px.
  assert.equal(projectileThreatens(bot, projectile("p1", { x: 450, y: 300 }, { x: -836, y: 0 })), true);
  // Passing 80 px above.
  assert.equal(projectileThreatens(bot, projectile("p2", { x: 450, y: 220 }, { x: -836, y: 0 })), false);
  // Already past the bot.
  assert.equal(projectileThreatens(bot, projectile("p3", { x: 250, y: 300 }, { x: -836, y: 0 })), false);
  // Homing shard locked on the bot.
  assert.equal(projectileThreatens(bot, projectile("p4", { x: 450, y: 220 }, { x: -560, y: 0 }, {
    weaponId: "shard",
    homing: { targetActorId: bot.id, turnRateRadiansPerSecond: 3 },
  })), true);
  // Lobbed grenade: landing next to the bot vs. far away.
  const lob = (target: { x: number; y: number }) => projectile("g", { x: 450, y: 300 }, { x: -300, y: 0 }, {
    weaponId: "grenade",
    splashRadius: 120,
    lob: { origin: { x: 600, y: 300 }, target, elapsedMs: 100, flightMs: 800, fuseMs: 600, landed: false, arcHeight: 60 },
  });
  assert.equal(projectileThreatens(bot, lob({ x: 340, y: 300 })), true);
  assert.equal(projectileThreatens(bot, lob({ x: 600, y: 500 })), false);
});

test("v2 evasion waits for the reaction time and honours the dodge chance", () => {
  const { world, bot } = createDuelWorld(300);
  const personality = createBotPersonality(bot.id, 1);
  const incoming = projectile("incoming-1", { x: 450, y: 300 }, { x: -836, y: 0 });
  world.projectiles.push(incoming);
  const tuning = (evadeChance: number): BotFairnessTuning => ({
    ...BOT_DIFFICULTY_PROFILES_V2.strong.fairness!,
    evadeChance,
    evadeReactionMs: 180,
  });
  const steer = (fairness: BotFairnessTuning | null, memory: BotProjectileMemory, timeMs: number) => {
    world.timeMs = timeMs;
    return planLocalBotSteering(bot, { x: 1, y: 0 }, createWorldSnapshot(world), personality, {
      fairness,
      memory,
    }).reason;
  };

  // Legacy: dodges at once.
  assert.equal(steer(null, new BotProjectileMemory(), 1_000), "evade-projectile");

  // v2 with a sure dodge: not before the reaction time.
  const sure = new BotProjectileMemory();
  assert.equal(steer(tuning(1), sure, 1_000), "none");
  assert.equal(steer(tuning(1), sure, 1_100), "none");
  assert.equal(steer(tuning(1), sure, 1_180), "evade-projectile");

  // v2 that never dodges.
  const never = new BotProjectileMemory();
  steer(tuning(0), never, 1_000);
  assert.equal(steer(tuning(0), never, 1_500), "none");

  // A projectile that would miss never triggers a dodge.
  world.projectiles = [projectile("miss-1", { x: 450, y: 220 }, { x: -836, y: 0 })];
  const miss = new BotProjectileMemory();
  steer(tuning(1), miss, 1_000);
  assert.equal(steer(tuning(1), miss, 1_500), "none");
});

test("v2 dodge chance matches the profile over many projectiles", () => {
  const { world, bot } = createDuelWorld(300);
  const personality = createBotPersonality(bot.id, 1);
  for (const id of ["casual", "normal", "strong"] as const) {
    const fairness = BOT_DIFFICULTY_PROFILES_V2[id].fairness!;
    let dodged = 0;
    const total = 400;
    for (let index = 0; index < total; index++) {
      const memory = new BotProjectileMemory();
      world.projectiles = [projectile(`pulse-shot-${index}`, { x: 450, y: 300 }, { x: -836, y: 0 })];
      world.timeMs = 0;
      planLocalBotSteering(bot, { x: 1, y: 0 }, createWorldSnapshot(world), personality, { fairness, memory });
      world.timeMs = fairness.evadeReactionMs;
      const reason = planLocalBotSteering(bot, { x: 1, y: 0 }, createWorldSnapshot(world), personality, { fairness, memory }).reason;
      if (reason === "evade-projectile") dodged++;
    }
    const share = dodged / total;
    assert.ok(Math.abs(share - fairness.evadeChance) < .08, `${id}: ${share} vs ${fairness.evadeChance}`);
  }
});
