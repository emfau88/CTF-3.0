import type { ActorState, WorldPosition } from "../actors";
import type { WorldSnapshot } from "../world";
import { hasLineOfSight } from "./BotCombatOpportunity";
import { deterministicUnit } from "./botDeterministicRandom";
import { enemyKnownToTeam } from "./BotTeamKnowledge";
import {
  navigationPathExists,
  projectToNavigablePosition,
} from "./GridBotNavigator";
import type {
  BotDecisionTrace,
  BotUtilityCandidate,
} from "./BotDecisionUtility";
import { BotUtilityArbiter } from "./BotDecisionUtility";
import type {
  BotDifficultyProfile,
  BotPersonality,
} from "./BotDifficulty";

export interface BotTargetSelection {
  readonly target: Readonly<ActorState> | null;
  readonly trace: BotDecisionTrace<"combat-target"> | null;
  readonly targetPerceived: boolean;
  readonly perceptionReason:
    | "visible"
    | "proximity"
    | "recent-memory"
    | "objective-location"
    | "team-assignment"
    | "search"
    | "none";
}

/** Legacy: bots sense enemies without sight within this range. */
export const LEGACY_PROXIMITY_SENSE_RANGE = 165;
/** v2: a searched spot or patrol point counts as checked within this range. */
export const BOT_SEARCH_REACHED_DISTANCE = 120;
/**
 * v2: a search spot or patrol point the bot has not reached after this long
 * (blocked, unreachable or projected away by navigation) is given up.
 */
export const BOT_SEARCH_GIVE_UP_MS = 8_000;

export class BotTargetSelector {
  private readonly arbiter = new BotUtilityArbiter<"combat-target">();
  private readonly memories = new Map<string, {
    readonly position: { readonly x: number; readonly y: number };
    readonly seenAtMs: number;
  }>();
  /** v2: last known enemy positions that have not been searched yet. */
  private readonly searchLeads = new Map<string, WorldPosition>();
  private patrolIndex: number | null = null;
  /** Current patrol point, moved onto a navigable cell. */
  private patrolPoint: WorldPosition | null = null;
  private searchGoalKey: string | null = null;
  private searchGoalSinceMs = 0;

  constructor(
    private readonly difficulty: BotDifficultyProfile,
    private readonly personality: BotPersonality,
  ) {}

  select(
    actor: Readonly<ActorState>,
    snapshot: WorldSnapshot,
    deltaMs: number,
    preferredTargetActorId?: string | null,
  ): BotTargetSelection {
    const perceived = snapshot.actors
      .filter((candidate) =>
        candidate.lifeState === "active" &&
        candidate.teamId !== null &&
        candidate.teamId !== actor.teamId
      )
      .map((candidate) => this.perceiveTarget(actor, candidate, snapshot))
      .filter((candidate) => candidate !== null);
    const candidates = perceived
      .map((candidate) => ({
        perceived: candidate,
        utility: targetCandidate(
          actor,
          candidate.target,
          snapshot,
          this.personality,
          candidate.target.id === preferredTargetActorId,
          candidate.reason,
        ),
      }))
      .map(({ perceived, utility }) => ({
        perceived,
        utility,
      }))
      .filter(({ utility }) => utility.score > 0);
    if (
      preferredTargetActorId &&
      !candidates.some(({ perceived }) =>
        perceived.target.id === preferredTargetActorId
      )
    ) {
      const assigned = snapshot.actors.find((candidate) =>
        candidate.id === preferredTargetActorId &&
        candidate.lifeState === "active" &&
        candidate.teamId !== actor.teamId &&
        (
          !this.difficulty.fairness ||
          enemyKnownToTeam(
            candidate,
            actor.teamId,
            snapshot,
            this.difficulty.awarenessRange,
          )
        )
      );
      if (assigned) {
        candidates.push({
          perceived: {
            target: assigned,
            targetPerceived: false,
            reason: "team-assignment",
          },
          utility: targetCandidate(
            actor,
            assigned,
            snapshot,
            this.personality,
            true,
            "team-assignment",
          ),
        });
      }
    }
    if (candidates.length === 0 && this.difficulty.fairness) {
      const search = this.searchTarget(actor, snapshot);
      if (search) {
        candidates.push({
          perceived: search,
          utility: targetCandidate(
            actor,
            search.target,
            snapshot,
            this.personality,
            true,
            "search",
          ),
        });
      }
    } else if (candidates.length === 0) {
      // Legacy radar: the nearest enemy anywhere on the map, real position.
      const strategicSearchTarget = snapshot.actors
        .filter((candidate) =>
          candidate.lifeState === "active" &&
          candidate.teamId !== null &&
          candidate.teamId !== actor.teamId
        )
        .sort((left, right) =>
          distanceBetweenActors(actor, left) -
            distanceBetweenActors(actor, right) ||
          left.id.localeCompare(right.id)
        )[0];
      if (strategicSearchTarget) {
        candidates.push({
          perceived: {
            target: strategicSearchTarget,
            targetPerceived: false,
            reason: "team-assignment",
          },
          utility: targetCandidate(
            actor,
            strategicSearchTarget,
            snapshot,
            this.personality,
            true,
            "team-assignment",
          ),
        });
      }
    }
    const utilities = candidates
      .map(({ utility }) => utility)
      .filter((candidate) => candidate.score > 0);
    if (utilities.length === 0) {
      this.arbiter.reset();
      return {
        target: null,
        trace: null,
        targetPerceived: false,
        perceptionReason: "none",
      };
    }
    const trace = this.arbiter.choose(
      utilities,
      deltaMs,
      this.difficulty.targetCommitMs,
    );
    const selected = candidates.find(({ perceived }) =>
      perceived.target.id === trace.selectedKey
    )?.perceived ?? null;
    return {
      target: selected?.target ?? null,
      trace,
      targetPerceived: selected?.targetPerceived ?? false,
      perceptionReason: selected?.reason ?? "none",
    };
  }

  reset(): void {
    this.arbiter.reset();
    this.memories.clear();
    this.searchLeads.clear();
    this.patrolIndex = null;
    this.patrolPoint = null;
    this.searchGoalKey = null;
  }

  /** True once the current search goal has been pursued for too long. */
  private searchGoalExpired(key: string, timeMs: number): boolean {
    if (this.searchGoalKey !== key) {
      this.searchGoalKey = key;
      this.searchGoalSinceMs = timeMs;
      return false;
    }
    return timeMs - this.searchGoalSinceMs >= BOT_SEARCH_GIVE_UP_MS;
  }

  /**
   * v2 replacement for the radar: with no enemy in sight the bot walks to
   * the last spot where it saw one, then patrols the map centre and the
   * enemy spawns. The returned target carries the searched position, not
   * the enemy's real one, and is never perceived, so the bot cannot shoot.
   */
  private searchTarget(
    actor: Readonly<ActorState>,
    snapshot: WorldSnapshot,
  ): {
    readonly target: Readonly<ActorState>;
    readonly targetPerceived: false;
    readonly reason: "search";
  } | null {
    const enemies = snapshot.actors
      .filter((candidate) =>
        candidate.lifeState === "active" &&
        candidate.teamId !== null &&
        candidate.teamId !== actor.teamId
      )
      .sort((left, right) => left.id.localeCompare(right.id));
    if (enemies.length === 0) return null;
    for (const [enemyId, position] of this.searchLeads) {
      if (
        !enemies.some((enemy) => enemy.id === enemyId) ||
        Math.hypot(
            position.x - actor.position.x,
            position.y - actor.position.y,
          ) <= BOT_SEARCH_REACHED_DISTANCE
      ) {
        this.searchLeads.delete(enemyId);
      }
    }
    const lead = [...this.searchLeads.entries()]
      .map(([enemyId, position]) => ({
        enemy: enemies.find((enemy) => enemy.id === enemyId)!,
        position,
        seenAtMs: this.memories.get(enemyId)?.seenAtMs ?? 0,
      }))
      .sort((left, right) =>
        right.seenAtMs - left.seenAtMs ||
        left.enemy.id.localeCompare(right.enemy.id)
      )[0];
    if (
      lead &&
      this.searchGoalExpired(`lead:${lead.enemy.id}`, snapshot.timeMs)
    ) {
      this.searchLeads.delete(lead.enemy.id);
      return this.searchTarget(actor, snapshot);
    }
    if (lead) {
      return {
        target: { ...lead.enemy, position: { ...lead.position } },
        targetPerceived: false,
        reason: "search",
      };
    }
    const patrol = patrolPoints(actor, snapshot);
    if (patrol.length === 0) return null;
    if (this.patrolIndex === null || this.patrolIndex >= patrol.length) {
      this.patrolIndex = Math.floor(
        deterministicUnit(`${actor.id}:${actor.lifeId}:patrol`) * patrol.length,
      ) % patrol.length;
      this.patrolPoint = null;
    }
    let point = this.patrolPoint ??
      this.choosePatrolPoint(actor, snapshot, patrol, this.patrolIndex);
    if (
      Math.hypot(point.x - actor.position.x, point.y - actor.position.y) <=
        BOT_SEARCH_REACHED_DISTANCE ||
      this.searchGoalExpired(`patrol:${this.patrolIndex}`, snapshot.timeMs)
    ) {
      point = this.choosePatrolPoint(
        actor,
        snapshot,
        patrol,
        (this.patrolIndex + 1) % patrol.length,
      );
      this.searchGoalExpired(`patrol:${this.patrolIndex}`, snapshot.timeMs);
    }
    return {
      target: { ...enemies[0]!, position: { ...point } },
      targetPerceived: false,
      reason: "search",
    };
  }

  /**
   * The first patrol point from `startIndex` on that the bot can walk to,
   * moved onto a navigable cell. Map centres can lie in water or a pit.
   */
  private choosePatrolPoint(
    actor: Readonly<ActorState>,
    snapshot: WorldSnapshot,
    patrol: readonly WorldPosition[],
    startIndex: number,
  ): WorldPosition {
    for (let offset = 0; offset < patrol.length; offset++) {
      const index = (startIndex + offset) % patrol.length;
      const projected = projectToNavigablePosition(
        actor.position,
        patrol[index]!,
        snapshot,
      );
      if (navigationPathExists(actor.position, projected, snapshot)) {
        this.patrolIndex = index;
        this.patrolPoint = projected;
        return projected;
      }
    }
    this.patrolIndex = startIndex;
    this.patrolPoint = projectToNavigablePosition(
      actor.position,
      patrol[startIndex]!,
      snapshot,
    );
    return this.patrolPoint;
  }

  private perceiveTarget(
    actor: Readonly<ActorState>,
    target: Readonly<ActorState>,
    snapshot: WorldSnapshot,
  ): {
    readonly target: Readonly<ActorState>;
    readonly targetPerceived: boolean;
    readonly reason: BotTargetSelection["perceptionReason"];
  } | null {
    const distance = Math.hypot(
      target.position.x - actor.position.x,
      target.position.y - actor.position.y,
    );
    const lineOfSight = hasLineOfSight(
      actor.position,
      target.position,
      snapshot.geometry.solids,
    );
    const proximity = distance <= (
      this.difficulty.fairness?.proximitySenseRange ??
        LEGACY_PROXIMITY_SENSE_RANGE
    );
    const visible = distance <= this.difficulty.awarenessRange &&
      (lineOfSight || proximity);
    if (visible) {
      this.memories.set(target.id, {
        position: { ...target.position },
        seenAtMs: snapshot.timeMs,
      });
      if (this.difficulty.fairness) {
        this.searchLeads.set(target.id, { ...target.position });
      }
      return {
        target,
        targetPerceived: true,
        reason: proximity && !lineOfSight ? "proximity" : "visible",
      };
    }
    const memory = this.memories.get(target.id);
    if (memory && snapshot.timeMs - memory.seenAtMs <= 1_250) {
      return {
        target: {
          ...target,
          position: { ...memory.position },
        },
        targetPerceived: true,
        reason: "recent-memory",
      };
    }
    const objectiveCarrier = snapshot.objectives.some((objective) =>
      objective.state.status === "carried" &&
      objective.state.interactingActorId === target.id
    );
    return objectiveCarrier
      ? {
        target,
        targetPerceived: false,
        reason: "objective-location",
      }
      : null;
  }
}

/**
 * v2 patrol route: the map centre and the enemy team's spawn points. Modes
 * without team spawn points use the enemies' spawn positions, which every
 * player knows from the map as well.
 */
function patrolPoints(
  actor: Readonly<ActorState>,
  snapshot: WorldSnapshot,
): WorldPosition[] {
  const bounds = snapshot.geometry.bounds;
  const teamSpawns = snapshot.spawnPoints
    .filter((spawn) => spawn.teamId && spawn.teamId !== actor.teamId)
    .sort((left, right) => left.id.localeCompare(right.id))
    .map((spawn) => ({ ...spawn.position }));
  const enemySpawns = teamSpawns.length > 0
    ? teamSpawns
    : snapshot.actors
      .filter((candidate) =>
        candidate.teamId !== null && candidate.teamId !== actor.teamId
      )
      .sort((left, right) => left.id.localeCompare(right.id))
      .map((candidate) => ({ ...candidate.spawnPosition }))
      .filter((position, index, all) =>
        all.findIndex((other) =>
          other.x === position.x && other.y === position.y
        ) === index
      );
  return [
    { x: (bounds.minX + bounds.maxX) / 2, y: (bounds.minY + bounds.maxY) / 2 },
    ...enemySpawns,
  ];
}

function distanceBetweenActors(
  left: Readonly<ActorState>,
  right: Readonly<ActorState>,
): number {
  return Math.hypot(
    right.position.x - left.position.x,
    right.position.y - left.position.y,
  );
}

function targetCandidate(
  actor: Readonly<ActorState>,
  target: Readonly<ActorState>,
  snapshot: WorldSnapshot,
  personality: BotPersonality,
  preferred: boolean,
  perceptionReason: BotTargetSelection["perceptionReason"],
): BotUtilityCandidate<"combat-target"> {
  const distance = Math.hypot(
    target.position.x - actor.position.x,
    target.position.y - actor.position.y,
  );
  const sight = hasLineOfSight(
    actor.position,
    target.position,
    snapshot.geometry.solids,
  );
  const healthPressure = 1 -
    Math.max(0, target.health) / Math.max(1, target.maxHealth);
  const objectiveCarrier = snapshot.objectives.some((objective) =>
    objective.state.status === "carried" &&
    objective.state.interactingActorId === target.id
  );
  const distanceScore = 1 - Math.min(1, distance / 1_200);
  const score = .2 +
    distanceScore * (.36 + personality.aggression * .12) +
    healthPressure * .16 +
    (sight ? .16 : -.08) +
    (objectiveCarrier ? .36 + personality.objectiveFocus * .12 : 0) +
    (preferred ? .2 : 0);
  return {
    key: target.id,
    kind: "combat-target",
    score,
    reason: objectiveCarrier
      ? "enemy-objective-carrier"
      : perceptionReason === "recent-memory"
      ? "recently-seen-threat"
      : perceptionReason === "team-assignment"
      ? "team-assigned-threat"
      : perceptionReason === "search"
      ? "searching-last-known-position"
      : sight
      ? "visible-threat"
      : "nearby-last-known-threat",
    emergency: objectiveCarrier,
  };
}
