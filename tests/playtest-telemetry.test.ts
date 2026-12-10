import assert from "node:assert/strict";
import test from "node:test";
import {
  createPlaytestTelemetryState,
  recordPlaytestFrame,
  summarizePlaytestTelemetry,
  type GameEvent,
  type MatchPhase,
} from "../src/core";

const ACTORS = [
  { id: "blue-player", teamId: "blue" },
  { id: "blue-player-2", teamId: "blue" },
  { id: "red-player", teamId: "red" },
  { id: "red-player-2", teamId: "red" },
] as const;

let eventCounter = 0;

function event(
  type: string,
  timeMs: number,
  fields: Partial<Pick<GameEvent, "sourceActorId" | "targetActorId">> = {},
  payload: Record<string, unknown> = {},
): GameEvent {
  eventCounter += 1;
  return { id: `e${eventCounter}`, type, timeMs, payload, ...fields };
}

function fired(weapon: string, source: string, timeMs: number): GameEvent {
  return event(`weapon.${weapon}Fired`, timeMs, { sourceActorId: source });
}

function damaged(
  source: string | undefined,
  target: string,
  weaponId: string,
  amount: number,
  timeMs: number,
): GameEvent {
  return event("actor.damaged", timeMs, { sourceActorId: source, targetActorId: target }, {
    amount,
    armorDamage: 0,
    healthDamage: amount,
    weaponId,
  });
}

function died(source: string | undefined, target: string, timeMs: number, reason?: string): GameEvent {
  return event("actor.died", timeMs, { sourceActorId: source, targetActorId: target }, {
    ...(reason ? { reason } : {}),
  });
}

function snapshot(timeMs: number, phase: MatchPhase) {
  return {
    timeMs,
    actors: ACTORS as unknown as Parameters<typeof recordPlaytestFrame>[1]["actors"],
    match: { phase } as Parameters<typeof recordPlaytestFrame>[1]["match"],
  };
}

test("playtest telemetry derives every M1 metric from the event stream", () => {
  const state = createPlaytestTelemetryState(["blue-player"]);
  const visible = (source: string) => source !== "red-player-2";
  const frame = (timeMs: number, events: GameEvent[], phase: MatchPhase = "running") =>
    recordPlaytestFrame(state, snapshot(timeMs, phase), events, visible);

  // Countdown events never count.
  frame(500, [died("red-player", "blue-player", 500)], "starting");
  frame(1_000, [
    fired("pulse", "blue-player", 1_000),
    fired("pulse", "blue-player", 1_000),
    fired("rail", "red-player", 1_000),
    fired("pulse", "red-player-2", 1_000),
    fired("pulse", "red-player-2", 1_000),
    fired("pulse", "red-player-2", 1_000),
  ]);
  frame(1_100, [damaged("blue-player", "red-player", "pulse", 10, 1_100)]);
  // Life 1: two attackers within 600 ms, the second one off-screen.
  frame(2_000, [damaged("red-player", "blue-player", "rail", 40, 2_000)]);
  frame(2_500, [damaged("red-player-2", "blue-player", "pulse", 10, 2_500)]);
  frame(2_600, [died("red-player-2", "blue-player", 2_600)]);
  frame(4_600, [event("actor.respawned", 4_600, { targetActorId: "blue-player" })]);
  // A kill, plus friendly fire that is no hit.
  frame(5_000, [
    fired("whip", "blue-player", 5_000),
    damaged("blue-player", "red-player", "whip", 30, 5_000),
    damaged("blue-player", "blue-player-2", "pulse", 5, 5_000),
    died("blue-player", "red-player", 5_000),
  ]);
  // Life 2: the 4 s pause splits the damage into two engagements.
  frame(10_000, [fired("rocket", "red-player", 9_900), damaged("red-player", "blue-player", "rocket", 20, 10_000)]);
  frame(14_000, [fired("rocket", "red-player", 13_900), damaged("red-player", "blue-player", "rocket", 20, 14_000)]);
  frame(15_500, [died("red-player", "blue-player", 15_500)]);
  // Life 3: a fall without any engagement.
  frame(17_500, [event("actor.respawned", 17_500, { targetActorId: "blue-player" })]);
  frame(20_000, [died(undefined, "blue-player", 20_000, "fall")]);
  frame(61_000, [], "ended");
  // Frames after the end are ignored.
  frame(62_000, [died("red-player", "blue-player", 62_000)], "ended");

  const summary = summarizePlaytestTelemetry(state);
  assert.equal(summary.playedMs, 60_000);
  const [human] = summary.humans;
  assert.ok(human);
  assert.equal(human.actorId, "blue-player");
  assert.equal(human.kills, 1);
  assert.equal(human.deaths, 3);
  assert.equal(human.falls, 1);
  assert.equal(human.killDeathRatio, 0.333);
  assert.equal(human.deathsPerMinute, 3);
  assert.equal(human.meanLifetimeMs, 5_000);
  assert.equal(human.medianLifetimeMs, 2_500);
  assert.equal(human.meanTimeToKillMs, 1_050);
  assert.equal(human.instantDeathShare, 0.5);
  assert.equal(human.meanAttackersBeforeDeath, 1);
  assert.deepEqual(human.damageTakenByWeapon, { pulse: 10, rail: 40, rocket: 40 });
  assert.equal(human.offscreenDamageShare, 0.111);
  assert.deepEqual(human.weapons, {
    pulse: { shots: 2, hits: 1 },
    whip: { shots: 1, hits: 1 },
  });
  assert.equal(human.hitRate, 0.667);
  assert.deepEqual(summary.botWeapons, {
    pulse: { shots: 3, hits: 1 },
    rail: { shots: 1, hits: 1 },
    rocket: { shots: 2, hits: 2 },
  });
  assert.equal(summary.botHitRate, 0.667);
});

test("playtest telemetry stays empty before the match runs and without visibility data", () => {
  const state = createPlaytestTelemetryState(["blue-player"]);
  recordPlaytestFrame(state, snapshot(0, "notStarted"), [fired("pulse", "blue-player", 0)]);
  recordPlaytestFrame(state, snapshot(100, "ended"), []);
  let summary = summarizePlaytestTelemetry(state);
  assert.equal(summary.playedMs, 0);
  assert.equal(summary.humans[0]?.deathsPerMinute, 0);
  assert.equal(summary.humans[0]?.hitRate, null);
  assert.equal(summary.humans[0]?.meanLifetimeMs, null);

  recordPlaytestFrame(state, snapshot(1_000, "running"), [
    damaged("red-player", "blue-player", "rail", 40, 1_000),
  ]);
  summary = summarizePlaytestTelemetry(state);
  assert.equal(summary.humans[0]?.offscreenDamageShare, null);
  assert.equal(summary.humans[0]?.killDeathRatio, null);
  // A hit without a fired event of its own (like the shard resonance) is no shot.
  assert.deepEqual(summary.botWeapons, { rail: { shots: 0, hits: 1 } });
  assert.equal(summary.botHitRate, null);
});
