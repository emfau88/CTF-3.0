import assert from "node:assert/strict";
import test from "node:test";
import {
  createActorState,
  createArenaBotControllerGroup,
  createArenaRoster,
  createEmptyWorldState,
  createTeamDeathmatchWorldState,
  createWorldSnapshot,
  GameplayCoreRuntime,
  GridBotNavigator,
  HELIX_CANOPY_V2,
  TeamDeathmatchMode,
  type BotRulesVersion,
  type CoreActionIntent,
  type CoreFrameResult,
} from "../src/core";
import {
  V2BotCharacterFacing,
  v2CharacterDirection,
  type V2CharacterDirection,
} from "../src/adapters/phaser/v2CharacterPresentation";

const FRAME_MS = 1_000 / 60;
const COUNTDOWN_MS = 2_000;
const TEAM_SIZES = { blue: 2, red: 2 } as const;

/** Helix TDM 2v2 as the game starts it: a human on blue, three bots. */
function startHelixMatch(countdownMs: number, botRules: BotRulesVersion = "legacy") {
  const bots = createArenaBotControllerGroup({
    modeId: "team-deathmatch",
    map: HELIX_CANOPY_V2,
    participants: createArenaRoster(TEAM_SIZES).filter((participant) =>
      participant.actorId !== "blue-player"
    ),
    humanActorIds: ["blue-player"],
    botRules,
  });
  const runtime = new GameplayCoreRuntime({
    mode: new TeamDeathmatchMode(),
    createWorld: () =>
      createTeamDeathmatchWorldState(HELIX_CANOPY_V2, { teamSizes: TEAM_SIZES }),
    humanActorIds: ["blue-player"],
    startCountdownMs: countdownMs,
  });
  let frame: CoreFrameResult = runtime.initialize();
  let sequence = 0;
  let timeMs = 0;
  return {
    get frame() {
      return frame;
    },
    /** One frame: bots read the snapshot, the human stands still. */
    step(): readonly CoreActionIntent[] {
      const actions = bots.readActions(frame.snapshot, FRAME_MS);
      sequence += 1;
      timeMs += FRAME_MS;
      frame = runtime.advance({ sequence, timeMs, deltaMs: FRAME_MS, actions });
      return actions;
    },
    nextActions(): readonly CoreActionIntent[] {
      return bots.readActions(frame.snapshot, FRAME_MS);
    },
  };
}

test("bots stay idle during the start countdown and then open like a match without one", () => {
  for (const botRules of ["legacy", "v2"] as const) {
    const counted = startHelixMatch(COUNTDOWN_MS, botRules);
    while (counted.frame.snapshot.match?.phase === "starting") {
      assert.deepEqual(counted.step(), [], `${botRules}: no bot input while locked`);
    }
    const immediate = startHelixMatch(0, botRules);
    assert.deepEqual(
      counted.nextActions(),
      immediate.nextActions(),
      `${botRules}: the countdown does not change the bots' first decisions`,
    );
  }
});

/** Facing changes per bot in the first two seconds after the countdown. */
function countFacingChanges(
  facingOf: (actorId: string) => (actor: Parameters<typeof v2CharacterDirection>[0]) => V2CharacterDirection,
): Map<string, number> {
  const match = startHelixMatch(COUNTDOWN_MS);
  while (match.frame.snapshot.match?.phase === "starting") match.step();
  const facing = new Map<string, V2CharacterDirection>();
  const changes = new Map<string, number>();
  for (let elapsedMs = 0; elapsedMs < 2_000; elapsedMs += FRAME_MS) {
    match.step();
    for (const actor of match.frame.snapshot.actors) {
      if (actor.id === "blue-player" || actor.lifeState !== "active") continue;
      const direction = facingOf(actor.id)(actor);
      const previous = facing.get(actor.id);
      if (previous && previous !== direction) {
        changes.set(actor.id, (changes.get(actor.id) ?? 0) + 1);
      }
      facing.set(actor.id, direction);
    }
  }
  return changes;
}

test("bot sprites on Helix do not flicker while teammates leave the base together", () => {
  // The raw input facing shows the problem the owner saw: the two red bots
  // keep switching between two sprite rows while they space out.
  const inputFacing = countFacingChanges(() => v2CharacterDirection);
  assert.ok((inputFacing.get("red-player") ?? 0) >= 15);

  const trackers = new Map<string, V2BotCharacterFacing>();
  const botFacing = countFacingChanges((actorId) => {
    const tracker = trackers.get(actorId) ?? new V2BotCharacterFacing();
    trackers.set(actorId, tracker);
    return (actor) => tracker.update(actor);
  });
  for (const actorId of ["blue-player-2", "red-player", "red-player-2"]) {
    assert.ok(
      (botFacing.get(actorId) ?? 0) <= 3,
      `${actorId} changed its facing ${botFacing.get(actorId)} times`,
    );
  }
});

test("a bot sprite follows its movement, keeps its facing at rest and turns axes with hysteresis", () => {
  const bot = createActorState({
    id: "facing-bot",
    kind: "player",
    teamId: "red",
    position: { x: 0, y: 0 },
    facing: { x: -1, y: 0 },
  });
  const facing = new V2BotCharacterFacing();
  const at = (x: number, y: number, input = { x: 0, y: 1 }) => {
    bot.velocity = { x, y };
    bot.lastMoveDirection = input;
    return facing.update(bot);
  };
  // At rest the spawn facing is kept, whatever the steering input says.
  assert.equal(at(0, 0, { x: -1, y: 0 }), "left");
  assert.equal(at(0, 0), "left");
  // Moving: the velocity decides, not the input.
  assert.equal(at(-200, 40), "left");
  // Near the diagonal the sprite stays on its axis ...
  assert.equal(at(-150, 170), "left");
  // ... and turns once the other axis clearly dominates.
  assert.equal(at(-120, 170), "down");
  assert.equal(at(-160, 150), "down");
  // A reversal on the same axis turns at once.
  assert.equal(at(10, -200), "up");
  // Slowing down keeps the last facing; a new life starts from the input.
  assert.equal(at(20, 20, { x: 1, y: 0 }), "up");
  bot.lifeState = "dead";
  facing.update(bot);
  bot.lifeState = "active";
  assert.equal(at(0, 0, { x: 1, y: 0 }), "right");
});

test("a bot moving at full speed on a 360 Hz display does not count as stuck", () => {
  const world = createEmptyWorldState("bot-navigation-refresh-rate");
  world.geometry = {
    bounds: { minX: 0, minY: 0, maxX: 1_200, maxY: 400 },
    solids: [],
    gaps: [],
  };
  const snapshot = createWorldSnapshot(world);
  const target = { x: 1_100, y: 200 };
  const frameMs = 1_000 / 360;
  const stepPx = 228 * frameMs / 1_000; // full speed: 0.63 px per frame
  const moving = new GridBotNavigator();
  let x = 100;
  for (let elapsedMs = 0; elapsedMs < 2_500; elapsedMs += frameMs) {
    moving.navigate({ x, y: 200 }, target, "far-target", snapshot, frameMs);
    x += stepPx;
  }
  assert.equal(moving.debugSnapshot().recoveryStage, 0);
  assert.equal(moving.debugSnapshot().stationaryMs, 0);

  // A bot that really stands still is still detected at the same rate.
  const blocked = new GridBotNavigator();
  for (let elapsedMs = 0; elapsedMs < 2_000; elapsedMs += frameMs) {
    blocked.navigate({ x: 100, y: 200 }, target, "far-target", snapshot, frameMs);
  }
  assert.equal(blocked.debugSnapshot().recoveryStage, 3);
});
