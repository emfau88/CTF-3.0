import type { ActorState } from "../actors";
import type { GameEvent } from "../events";
import type { WorldSnapshot } from "../world";

/**
 * Owner playtest telemetry (milestone M1). Pure and framework-neutral: the
 * adapter feeds every frame's events and, for damage taken by a human, whether
 * the attacker was inside the visible camera area. Nothing here sends data
 * anywhere; the result dialog offers a local JSON download.
 */

/** Damage closer together than this belongs to the same engagement. */
export const PLAYTEST_ENGAGEMENT_GAP_MS = 3_000;
/** A death this soon after the engagement's first hit counts as "instant". */
export const PLAYTEST_INSTANT_DEATH_MS = 1_000;
/** Attackers counted in this window before a death. */
export const PLAYTEST_ATTACKER_WINDOW_MS = 3_000;

const FIRED_EVENT_PATTERN = /^weapon\.([a-z]+)Fired$/;

export interface PlaytestWeaponCounter {
  shots: number;
  hits: number;
}

interface DamageSample {
  readonly timeMs: number;
  readonly sourceActorId: string | undefined;
}

interface HumanTracker {
  readonly actorId: string;
  lifeStartMs: number | null;
  readonly lifetimesMs: number[];
  readonly timeToKillMs: number[];
  readonly attackersBeforeDeath: number[];
  kills: number;
  deaths: number;
  falls: number;
  readonly damageTakenByWeapon: Record<string, number>;
  damageFromEnemies: number;
  damageVisibilityKnown: number;
  damageFromOffscreen: number;
  engagementStartMs: number | null;
  lastDamageMs: number | null;
  recentDamage: DamageSample[];
  readonly weapons: Record<string, PlaytestWeaponCounter>;
}

export interface PlaytestTelemetryState {
  readonly humanActorIds: readonly string[];
  startTimeMs: number | null;
  lastTimeMs: number | null;
  finished: boolean;
  readonly humans: Record<string, HumanTracker>;
  readonly botWeapons: Record<string, PlaytestWeaponCounter>;
}

export interface PlaytestHumanSummary {
  readonly actorId: string;
  readonly kills: number;
  readonly deaths: number;
  readonly falls: number;
  readonly killDeathRatio: number | null;
  readonly deathsPerMinute: number;
  readonly meanLifetimeMs: number | null;
  readonly medianLifetimeMs: number | null;
  readonly meanTimeToKillMs: number | null;
  readonly instantDeathShare: number | null;
  readonly meanAttackersBeforeDeath: number | null;
  readonly damageTakenByWeapon: Readonly<Record<string, number>>;
  readonly offscreenDamageShare: number | null;
  readonly weapons: Readonly<Record<string, PlaytestWeaponCounter>>;
  readonly hitRate: number | null;
}

export interface PlaytestTelemetrySummary {
  readonly schemaVersion: 1;
  readonly playedMs: number;
  readonly humans: readonly PlaytestHumanSummary[];
  readonly botWeapons: Readonly<Record<string, PlaytestWeaponCounter>>;
  readonly botHitRate: number | null;
}

/** Answers whether the attacker was visible to the damaged human; undefined if unknown. */
export type PlaytestVisibilityCheck = (
  sourceActorId: string,
  targetActorId: string,
) => boolean | undefined;

export function createPlaytestTelemetryState(
  humanActorIds: readonly string[],
): PlaytestTelemetryState {
  const humans: Record<string, HumanTracker> = {};
  for (const actorId of humanActorIds) {
    humans[actorId] = {
      actorId,
      lifeStartMs: null,
      lifetimesMs: [],
      timeToKillMs: [],
      attackersBeforeDeath: [],
      kills: 0,
      deaths: 0,
      falls: 0,
      damageTakenByWeapon: {},
      damageFromEnemies: 0,
      damageVisibilityKnown: 0,
      damageFromOffscreen: 0,
      engagementStartMs: null,
      lastDamageMs: null,
      recentDamage: [],
      weapons: {},
    };
  }
  return {
    humanActorIds: [...humanActorIds],
    startTimeMs: null,
    lastTimeMs: null,
    finished: false,
    humans,
    botWeapons: {},
  };
}

/**
 * Records one frame. Only frames of a running match count; events of the
 * start countdown or after the end are ignored.
 */
export function recordPlaytestFrame(
  state: PlaytestTelemetryState,
  snapshot: Pick<WorldSnapshot, "timeMs" | "actors" | "match">,
  events: readonly GameEvent[],
  isSourceVisible?: PlaytestVisibilityCheck,
): void {
  if (state.finished) return;
  const phase = snapshot.match?.phase ?? "running";
  if (phase === "ended") {
    // The frame that ends the match still carries its final events.
    if (state.startTimeMs === null) return;
    state.finished = true;
  } else if (phase !== "running") {
    return;
  }
  if (state.startTimeMs === null) {
    state.startTimeMs = snapshot.timeMs;
    for (const human of Object.values(state.humans)) {
      human.lifeStartMs = snapshot.timeMs;
    }
  }
  state.lastTimeMs = snapshot.timeMs;
  const teams = new Map(snapshot.actors.map((actor) => [actor.id, actor.teamId]));
  for (const event of events) {
    recordEvent(state, teams, event, isSourceVisible);
  }
}

function recordEvent(
  state: PlaytestTelemetryState,
  teams: ReadonlyMap<string, ActorState["teamId"]>,
  event: GameEvent,
  isSourceVisible: PlaytestVisibilityCheck | undefined,
): void {
  const fired = FIRED_EVENT_PATTERN.exec(event.type);
  if (fired && event.sourceActorId) {
    counterFor(state, event.sourceActorId, fired[1]!).shots += 1;
    return;
  }
  if (event.type === "actor.damaged") {
    recordDamage(state, teams, event, isSourceVisible);
  } else if (event.type === "actor.died") {
    recordDeath(state, teams, event);
  } else if (event.type === "actor.respawned" && event.targetActorId) {
    const human = state.humans[event.targetActorId];
    if (human) human.lifeStartMs = event.timeMs;
  }
}

function recordDamage(
  state: PlaytestTelemetryState,
  teams: ReadonlyMap<string, ActorState["teamId"]>,
  event: GameEvent,
  isSourceVisible: PlaytestVisibilityCheck | undefined,
): void {
  const payload = readRecord(event.payload);
  const weaponId = typeof payload.weaponId === "string" ? payload.weaponId : "unknown";
  const dealt = readNumber(payload.armorDamage) + readNumber(payload.healthDamage);
  const source = event.sourceActorId;
  const target = event.targetActorId;
  const hostile = isHostile(teams, source, target);
  if (source && target && hostile) {
    counterFor(state, source, weaponId).hits += 1;
  }
  const human = target ? state.humans[target] : undefined;
  if (!human || !target) return;
  human.damageTakenByWeapon[weaponId] =
    (human.damageTakenByWeapon[weaponId] ?? 0) + dealt;
  if (!hostile || !source) return;
  human.damageFromEnemies += dealt;
  const visible = isSourceVisible?.(source, target);
  if (visible !== undefined) {
    human.damageVisibilityKnown += dealt;
    if (!visible) human.damageFromOffscreen += dealt;
  }
  if (
    human.lastDamageMs === null ||
    event.timeMs - human.lastDamageMs > PLAYTEST_ENGAGEMENT_GAP_MS
  ) {
    human.engagementStartMs = event.timeMs;
  }
  human.lastDamageMs = event.timeMs;
  human.recentDamage.push({ timeMs: event.timeMs, sourceActorId: source });
  const cutoff = event.timeMs - PLAYTEST_ATTACKER_WINDOW_MS;
  while (human.recentDamage.length > 0 && human.recentDamage[0]!.timeMs < cutoff) {
    human.recentDamage.shift();
  }
}

function recordDeath(
  state: PlaytestTelemetryState,
  teams: ReadonlyMap<string, ActorState["teamId"]>,
  event: GameEvent,
): void {
  const source = event.sourceActorId;
  const target = event.targetActorId;
  if (source && state.humans[source] && isHostile(teams, source, target)) {
    state.humans[source]!.kills += 1;
  }
  const human = target ? state.humans[target] : undefined;
  if (!human) return;
  human.deaths += 1;
  if (readRecord(event.payload).reason === "fall") human.falls += 1;
  if (human.lifeStartMs !== null) {
    human.lifetimesMs.push(Math.max(0, event.timeMs - human.lifeStartMs));
  }
  human.lifeStartMs = null;
  const engaged = human.lastDamageMs !== null &&
    event.timeMs - human.lastDamageMs <= PLAYTEST_ENGAGEMENT_GAP_MS;
  if (engaged && human.engagementStartMs !== null) {
    human.timeToKillMs.push(event.timeMs - human.engagementStartMs);
  }
  const cutoff = event.timeMs - PLAYTEST_ATTACKER_WINDOW_MS;
  const attackers = new Set(
    human.recentDamage
      .filter((sample) => sample.timeMs >= cutoff && sample.sourceActorId)
      .map((sample) => sample.sourceActorId),
  );
  human.attackersBeforeDeath.push(attackers.size);
  human.engagementStartMs = null;
  human.lastDamageMs = null;
  human.recentDamage = [];
}

export function summarizePlaytestTelemetry(
  state: PlaytestTelemetryState,
): PlaytestTelemetrySummary {
  const playedMs = state.startTimeMs === null || state.lastTimeMs === null
    ? 0
    : Math.max(0, state.lastTimeMs - state.startTimeMs);
  const minutes = playedMs / 60_000;
  const humans = state.humanActorIds.flatMap((actorId) => {
    const human = state.humans[actorId];
    if (!human) return [];
    const summary: PlaytestHumanSummary = {
      actorId,
      kills: human.kills,
      deaths: human.deaths,
      falls: human.falls,
      killDeathRatio: human.deaths > 0 ? round(human.kills / human.deaths) : null,
      deathsPerMinute: minutes > 0 ? round(human.deaths / minutes) : 0,
      meanLifetimeMs: mean(human.lifetimesMs),
      medianLifetimeMs: median(human.lifetimesMs),
      meanTimeToKillMs: mean(human.timeToKillMs),
      instantDeathShare: human.timeToKillMs.length > 0
        ? round(
          human.timeToKillMs.filter((ms) => ms < PLAYTEST_INSTANT_DEATH_MS).length /
            human.timeToKillMs.length,
        )
        : null,
      meanAttackersBeforeDeath: mean(human.attackersBeforeDeath),
      damageTakenByWeapon: roundValues(human.damageTakenByWeapon),
      offscreenDamageShare: human.damageVisibilityKnown > 0
        ? round(human.damageFromOffscreen / human.damageVisibilityKnown)
        : null,
      weapons: copyCounters(human.weapons),
      hitRate: hitRate(human.weapons),
    };
    return [summary];
  });
  return {
    schemaVersion: 1,
    playedMs: Math.round(playedMs),
    humans,
    botWeapons: copyCounters(state.botWeapons),
    botHitRate: hitRate(state.botWeapons),
  };
}

function counterFor(
  state: PlaytestTelemetryState,
  actorId: string,
  weaponId: string,
): PlaytestWeaponCounter {
  const counters = state.humans[actorId]?.weapons ?? state.botWeapons;
  counters[weaponId] ??= { shots: 0, hits: 0 };
  return counters[weaponId]!;
}

function isHostile(
  teams: ReadonlyMap<string, ActorState["teamId"]>,
  source: string | undefined,
  target: string | undefined,
): boolean {
  if (!source || !target || source === target) return false;
  const sourceTeam = teams.get(source);
  const targetTeam = teams.get(target);
  return sourceTeam === undefined || targetTeam === undefined ||
    sourceTeam === null || sourceTeam !== targetTeam;
}

/**
 * Hits per shot over weapons that fired. Damage without a fired event of its
 * own (for example the shard resonance burst) stays out of the rate.
 */
function hitRate(counters: Readonly<Record<string, PlaytestWeaponCounter>>): number | null {
  let shots = 0;
  let hits = 0;
  for (const counter of Object.values(counters)) {
    if (counter.shots === 0) continue;
    shots += counter.shots;
    hits += counter.hits;
  }
  return shots > 0 ? round(hits / shots) : null;
}

function copyCounters(
  counters: Readonly<Record<string, PlaytestWeaponCounter>>,
): Record<string, PlaytestWeaponCounter> {
  return Object.fromEntries(
    Object.entries(counters)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([id, counter]) => [id, { ...counter }]),
  );
}

function roundValues(values: Readonly<Record<string, number>>): Record<string, number> {
  return Object.fromEntries(
    Object.entries(values)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([id, value]) => [id, round(value)]),
  );
}

function mean(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  return round(values.reduce((sum, value) => sum + value, 0) / values.length);
}

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return round(
    sorted.length % 2 === 1
      ? sorted[middle]!
      : (sorted[middle - 1]! + sorted[middle]!) / 2,
  );
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function readRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? value as Record<string, unknown> : {};
}

function readNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}
