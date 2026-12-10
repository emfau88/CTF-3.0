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
  BOT_COMBAT_STRAFE_MAX_MS,
  BotCombatStrafe,
  BotProjectileMemory,
  BotTargetSelector,
  createBotPersonality,
  enemyKnownToTeam,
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

function angleBetween(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.abs(Math.atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y));
}

/** Aim errors of the first shots against a target strafing sideways. */
function directAimErrors(profile: BotDifficultyProfile, lateralSpeed: number): number[] {
  const { world, bot, target } = createDuelWorld(400);
  world.map = { ...world.map!, weaponRoster: ["pulse"] };
  bot.weapons.shardAmmo = 0;
  target.velocity = { x: 0, y: lateralSpeed };
  const combat = new TdmBotCombatController(undefined, profile);
  const errors: number[] = [];
  for (let timeMs = FRAME_MS; timeMs <= 6_000 && errors.length < 30; timeMs += FRAME_MS) {
    setWeaponCooldown(bot.weapons, "pulse", Math.max(0, weaponCooldown(bot.weapons, "pulse") - FRAME_MS));
    world.timeMs = timeMs;
    const action = combat.readAction(bot, target, createWorldSnapshot(world), FRAME_MS);
    if (!action?.direction) continue;
    errors.push(angleBetween(action.direction, { x: 1, y: 0 }));
    setWeaponCooldown(bot.weapons, "pulse", ARENA_WEAPON_CATALOG.pulse.cooldownMs);
  }
  return errors;
}

test("v2 direct aim errs more on easier difficulties and against strafing targets", () => {
  const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
  // Standing target: no lead, the error alone decides.
  const casual = mean(directAimErrors(BOT_DIFFICULTY_PROFILES_V2.casual, 0));
  const strong = mean(directAimErrors(BOT_DIFFICULTY_PROFILES_V2.strong, 0));
  assert.ok(casual > strong * 2, `casual ${casual} vs strong ${strong}`);
  for (const id of ["casual", "normal", "strong"] as const) {
    const fairness = BOT_DIFFICULTY_PROFILES_V2[id].fairness!;
    const still = directAimErrors(BOT_DIFFICULTY_PROFILES_V2[id], 0);
    // Never beyond the profile maximum.
    assert.ok(Math.max(...still) <= fairness.directAimErrorRad + 1e-9, id);
  }
  // Legacy aims exactly at a standing target.
  assert.ok(directAimErrors(BOT_DIFFICULTY_PROFILES.normal, 0).every((error) => error < 1e-9));
});

test("v2 leads strafing targets only partly, by difficulty", () => {
  // Aim angle above the line of sight = lead; mean over many shots removes the noise.
  const meanLead = (id: "casual" | "strong") => {
    const { world, bot, target } = createDuelWorld(400);
    world.map = { ...world.map!, weaponRoster: ["pulse"] };
    bot.weapons.shardAmmo = 0;
    target.velocity = { x: 0, y: 228 };
    const combat = new TdmBotCombatController(undefined, BOT_DIFFICULTY_PROFILES_V2[id]);
    const leads: number[] = [];
    for (let timeMs = FRAME_MS; timeMs <= 9_000 && leads.length < 40; timeMs += FRAME_MS) {
      setWeaponCooldown(bot.weapons, "pulse", Math.max(0, weaponCooldown(bot.weapons, "pulse") - FRAME_MS));
      world.timeMs = timeMs;
      const action = combat.readAction(bot, target, createWorldSnapshot(world), FRAME_MS);
      if (!action?.direction) continue;
      leads.push(Math.atan2(action.direction.y, action.direction.x));
      setWeaponCooldown(bot.weapons, "pulse", ARENA_WEAPON_CATALOG.pulse.cooldownMs);
    }
    return leads.reduce((sum, value) => sum + value, 0) / leads.length;
  };
  // Full lead at 400 px with 836 px/s against 228 px/s: about 15.8°.
  const full = Math.atan2(228 * (400 / Math.sqrt(836 * 836 - 228 * 228)), 400);
  const casual = meanLead("casual");
  const strong = meanLead("strong");
  assert.ok(strong > casual, `strong ${strong} vs casual ${casual}`);
  assert.ok(strong < full, "strong does not over-lead");
  assert.ok(casual < full * .5, "casual leads little");
});

test("v2 grenades scatter around the target within the profile radius", () => {
  for (const id of ["casual", "strong"] as const) {
    const { world, bot, target } = createDuelWorld(260);
    world.map = { ...world.map!, weaponRoster: ["grenade"] };
    bot.weapons.grenadeAmmo = 40;
    bot.weapons.pulseAmmo = 0;
    bot.weapons.shardAmmo = 0;
    const combat = new TdmBotCombatController(undefined, BOT_DIFFICULTY_PROFILES_V2[id]);
    const offsets: number[] = [];
    for (let timeMs = FRAME_MS; timeMs <= 30_000 && offsets.length < 12; timeMs += FRAME_MS) {
      setWeaponCooldown(bot.weapons, "grenade", Math.max(0, weaponCooldown(bot.weapons, "grenade") - FRAME_MS));
      world.timeMs = timeMs;
      const action = combat.readAction(bot, target, createWorldSnapshot(world), FRAME_MS);
      const payload = action?.payload as { weaponId?: string; targetPosition?: { x: number; y: number } } | undefined;
      if (payload?.weaponId !== "grenade" || !payload.targetPosition) continue;
      offsets.push(Math.hypot(payload.targetPosition.x - target.position.x, payload.targetPosition.y - target.position.y));
      setWeaponCooldown(bot.weapons, "grenade", ARENA_WEAPON_CATALOG.grenade.cooldownMs);
    }
    assert.ok(offsets.length >= 3, `${id} throws grenades (${offsets.length})`);
    const scatter = BOT_DIFFICULTY_PROFILES_V2[id].fairness!.grenadeScatterPx;
    assert.ok(offsets.every((offset) => offset <= scatter + 1e-9), id);
    assert.ok(offsets.some((offset) => offset > 1), `${id} does not throw perfectly`);
  }
});

/** Delay of the first shot after a wall between bot and target disappears. */
function reacquireDelayMs(profile: BotDifficultyProfile, hiddenMs: number): number {
  const { world, bot, target } = createDuelWorld(400);
  world.map = { ...world.map!, weaponRoster: ["pulse"] };
  bot.weapons.shardAmmo = 0;
  const wall = { id: "cover", x: 480, y: 200, width: 40, height: 200 };
  const combat = new TdmBotCombatController(undefined, profile);
  // Frame-aligned, so the first visible frame is exactly showAt.
  const hideAt = FRAME_MS * 64;
  const showAt = hideAt + Math.round(hiddenMs / FRAME_MS) * FRAME_MS;
  for (let timeMs = FRAME_MS; timeMs <= showAt + 2_000; timeMs += FRAME_MS) {
    world.geometry = { ...world.geometry, solids: timeMs >= hideAt && timeMs < showAt ? [wall] : [] };
    // Keep the weapon ready so only the reaction decides.
    setWeaponCooldown(bot.weapons, "pulse", 0);
    world.timeMs = timeMs;
    const action = combat.readAction(bot, target, createWorldSnapshot(world), FRAME_MS, true);
    if (action && timeMs >= showAt) return timeMs - showAt;
  }
  return Number.POSITIVE_INFINITY;
}

test("v2 bots need part of their reaction time again after losing sight", () => {
  // Legacy: the remembered target is fired at in the first visible frame.
  assert.equal(reacquireDelayMs(BOT_DIFFICULTY_PROFILES.normal, 800), 0);
  for (const id of ["casual", "normal", "strong"] as const) {
    const profile = BOT_DIFFICULTY_PROFILES_V2[id];
    const expected = profile.reactionMs * profile.fairness!.reacquireReactionShare;
    const delay = reacquireDelayMs(profile, 800);
    assert.ok(delay >= expected - FRAME_MS && delay <= expected + 2 * FRAME_MS, `${id}: ${delay} vs ${expected}`);
    // A short break of sight (under 400 ms) costs nothing.
    assert.equal(reacquireDelayMs(profile, 300), 0, `${id} short break`);
  }
});

/** Steering of a bot holding its position against the target for `durationMs`. */
function holdSteering(
  fairness: BotFairnessTuning | null,
  durationMs: number,
  configure?: (world: WorldState) => void,
): { readonly reason: string; readonly direction: { x: number; y: number } }[] {
  const { world, bot, target } = createDuelWorld(300);
  configure?.(world);
  const personality = createBotPersonality(bot.id, 1);
  const memory = new BotProjectileMemory();
  const strafe = new BotCombatStrafe();
  const frames: { reason: string; direction: { x: number; y: number } }[] = [];
  for (let timeMs = 0; timeMs < durationMs; timeMs += FRAME_MS) {
    world.timeMs = timeMs;
    const steering = planLocalBotSteering(bot, { x: 0, y: 0 }, createWorldSnapshot(world), personality, {
      fairness,
      memory,
      strafe,
      holdAgainst: target.position,
    });
    frames.push({ reason: steering.reason, direction: { ...steering.direction } });
  }
  return frames;
}

test("legacy bots stand still while holding; v2 bots strafe by difficulty", () => {
  assert.ok(holdSteering(null, 5_000).every((frame) => frame.reason === "none"));
  const shares: number[] = [];
  for (const id of ["casual", "normal", "strong"] as const) {
    const fairness = BOT_DIFFICULTY_PROFILES_V2[id].fairness!;
    // Many lives average out the per-segment rolls.
    let strafing = 0;
    let total = 0;
    for (let life = 0; life < 30; life++) {
      const frames = holdSteering(fairness, 8_000, (world) => {
        world.actors[0]!.lifeId = life + 1;
      });
      strafing += frames.filter((frame) => frame.reason === "combat-strafe").length;
      total += frames.length;
    }
    const share = strafing / total;
    shares.push(share);
    assert.ok(Math.abs(share - fairness.combatStrafeShare) < .12, `${id}: ${share}`);
  }
  assert.ok(shares[0]! < shares[1]! && shares[1]! < shares[2]!);
});

test("v2 strafing runs sideways to the target and changes direction", () => {
  const fairness = { ...BOT_DIFFICULTY_PROFILES_V2.strong.fairness!, combatStrafeShare: 1 };
  const frames = holdSteering(fairness, 6_000).filter((frame) => frame.reason === "combat-strafe");
  assert.ok(frames.length > 0);
  // Target is straight to the right: strafing is purely vertical.
  assert.ok(frames.every((frame) => Math.abs(frame.direction.x) < 1e-9 && Math.abs(Math.abs(frame.direction.y) - 1) < 1e-9));
  const signs = frames.map((frame) => Math.sign(frame.direction.y));
  const changes = signs.slice(1).filter((sign, index) => sign !== signs[index]).length;
  // 6 s with 700-1400 ms segments: at least 4 changes of direction.
  assert.ok(changes >= 6_000 / BOT_COMBAT_STRAFE_MAX_MS - 1, `changes ${changes}`);
});

test("v2 strafing never runs into a gap or wall", () => {
  const fairness = { ...BOT_DIFFICULTY_PROFILES_V2.strong.fairness!, combatStrafeShare: 1 };
  // Pit just above the bot, wall just below: no sideways room at all.
  const boxedIn = holdSteering(fairness, 3_000, (world) => {
    world.geometry = {
      ...world.geometry,
      gaps: [{ id: "pit", x: 200, y: 180, width: 200, height: 80 }],
      solids: [{ id: "wall", x: 200, y: 340, width: 200, height: 40 }],
    };
  });
  assert.ok(boxedIn.every((frame) => frame.reason !== "combat-strafe"));
  // Pit above only: the bot strafes downwards only.
  const pitAbove = holdSteering(fairness, 3_000, (world) => {
    world.geometry = { ...world.geometry, gaps: [{ id: "pit", x: 200, y: 180, width: 200, height: 80 }] };
  }).filter((frame) => frame.reason === "combat-strafe");
  assert.ok(pitAbove.length > 0);
  assert.ok(pitAbove.every((frame) => frame.direction.y > 0));
});

/** A bot at (300, 300) and one enemy; optional walls. */
function perceptionWorld(enemyPosition: { x: number; y: number }, solids: { id: string; x: number; y: number; width: number; height: number }[] = []) {
  const { world, bot, target } = createDuelWorld(300);
  world.geometry = { bounds: { minX: 0, minY: 0, maxX: 2_400, maxY: 1_200 }, solids, gaps: [] };
  target.position = { ...enemyPosition };
  world.spawnPoints = [
    { id: "blue-spawn-a", position: { x: 2_100, y: 300 }, teamId: "blue" },
    { id: "red-spawn-a", position: { x: 200, y: 900 }, teamId: "red" },
  ];
  return { world, bot, target };
}

test("v2 senses enemies behind walls only at short range", () => {
  // Enemy 140 px away, wall in between.
  const wall = { id: "wall", x: 360, y: 250, width: 20, height: 100 };
  const select = (profile: BotDifficultyProfile, distance: number) => {
    const { world, bot } = perceptionWorld({ x: 300 + distance, y: 300 }, [wall]);
    const selector = new BotTargetSelector(profile, createBotPersonality(bot.id, 1));
    return selector.select(bot, createWorldSnapshot(world), FRAME_MS);
  };
  assert.equal(select(BOT_DIFFICULTY_PROFILES.normal, 140).perceptionReason, "proximity");
  assert.equal(select(BOT_DIFFICULTY_PROFILES_V2.strong, 110).perceptionReason, "proximity");
  assert.notEqual(select(BOT_DIFFICULTY_PROFILES_V2.strong, 140).perceptionReason, "proximity");
  assert.notEqual(select(BOT_DIFFICULTY_PROFILES_V2.casual, 110).perceptionReason, "proximity");
});

test("v2 has no radar: an unseen enemy is searched for, not tracked", () => {
  // Enemy far away behind a long wall with a passage at the bottom.
  const wall = { id: "wall", x: 1_000, y: 0, width: 40, height: 1_000 };
  const enemyAt = { x: 1_800, y: 700 };
  const legacy = (() => {
    const { world, bot } = perceptionWorld(enemyAt, [wall]);
    const selector = new BotTargetSelector(BOT_DIFFICULTY_PROFILES.normal, createBotPersonality(bot.id, 1));
    return selector.select(bot, createWorldSnapshot(world), FRAME_MS);
  })();
  // Legacy knows the real position.
  assert.deepEqual(legacy.target?.position, enemyAt);
  assert.equal(legacy.targetPerceived, false);

  const { world, bot } = perceptionWorld(enemyAt, [wall]);
  const selector = new BotTargetSelector(BOT_DIFFICULTY_PROFILES_V2.strong, createBotPersonality(bot.id, 1));
  const v2 = selector.select(bot, createWorldSnapshot(world), FRAME_MS);
  assert.equal(v2.perceptionReason, "search");
  assert.equal(v2.targetPerceived, false);
  // It heads for the map centre or the enemy spawn (moved onto a navigable
  // cell), never the real position.
  const patrol = [{ x: 1_200, y: 600 }, { x: 2_100, y: 300 }];
  const near = (a: { x: number; y: number }, b: { x: number; y: number }, range: number) =>
    Math.hypot(a.x - b.x, a.y - b.y) <= range;
  assert.ok(patrol.some((point) => near(point, v2.target!.position, 48)), JSON.stringify(v2.target!.position));
  assert.ok(!near(enemyAt, v2.target!.position, 200));
});

test("v2 searches the last known position, then patrols", () => {
  const wall = { id: "wall", x: 1_000, y: 0, width: 40, height: 1_200 };
  const { world, bot, target } = perceptionWorld({ x: 700, y: 300 }, [wall]);
  const selector = new BotTargetSelector(BOT_DIFFICULTY_PROFILES_V2.strong, createBotPersonality(bot.id, 1));
  world.timeMs = 0;
  assert.equal(selector.select(bot, createWorldSnapshot(world), FRAME_MS).perceptionReason, "visible");
  // The enemy runs behind the wall; memory runs out after 1.25 s.
  target.position = { x: 1_800, y: 700 };
  world.timeMs = 2_000;
  const lead = selector.select(bot, createWorldSnapshot(world), FRAME_MS);
  assert.equal(lead.perceptionReason, "search");
  assert.deepEqual(lead.target?.position, { x: 700, y: 300 });
  // Reaching the spot without finding anyone: patrol instead.
  bot.position = { x: 690, y: 300 };
  world.timeMs = 3_000;
  const patrol = selector.select(bot, createWorldSnapshot(world), FRAME_MS);
  assert.equal(patrol.perceptionReason, "search");
  assert.notDeepEqual(patrol.target?.position, { x: 700, y: 300 });
  assert.notDeepEqual(patrol.target?.position, target.position);
});

test("v2 team knowledge: seen by a teammate or carrying an objective", () => {
  const wall = { id: "wall", x: 1_000, y: 0, width: 40, height: 1_200 };
  const { world, target } = perceptionWorld({ x: 1_800, y: 700 }, [wall]);
  assert.equal(enemyKnownToTeam(target, "red", createWorldSnapshot(world), 950), false);
  const scout = createActorState({ id: "red-scout", kind: "bot", teamId: "red", position: { x: 1_500, y: 700 }, radius: 16 });
  world.actors.push(scout);
  assert.equal(enemyKnownToTeam(target, "red", createWorldSnapshot(world), 950), true);
  // Out of the scout's range.
  scout.position = { x: 1_100, y: 100 };
  assert.equal(enemyKnownToTeam(target, "red", createWorldSnapshot(world), 650), false);
});

test("v2 ignores team assignments of enemies nobody on the team sees", () => {
  const wall = { id: "wall", x: 1_000, y: 0, width: 40, height: 1_200 };
  const { world, bot, target } = perceptionWorld({ x: 1_800, y: 700 }, [wall]);
  const legacy = new BotTargetSelector(BOT_DIFFICULTY_PROFILES.normal, createBotPersonality(bot.id, 1))
    .select(bot, createWorldSnapshot(world), FRAME_MS, target.id);
  assert.equal(legacy.perceptionReason, "team-assignment");
  assert.deepEqual(legacy.target?.position, target.position);
  const v2 = new BotTargetSelector(BOT_DIFFICULTY_PROFILES_V2.normal, createBotPersonality(bot.id, 1))
    .select(bot, createWorldSnapshot(world), FRAME_MS, target.id);
  assert.equal(v2.perceptionReason, "search");
});
