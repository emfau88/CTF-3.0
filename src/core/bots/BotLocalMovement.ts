import type { ActorState, WorldPosition } from "../actors";
import type { ProjectileState } from "../combat";
import type { WorldSnapshot } from "../world";
import type { BotFairnessTuning, BotPersonality } from "./BotDifficulty";
import { deterministicUnit } from "./botDeterministicRandom";

/** v2: extra distance beyond both radii that still counts as a hit. */
export const BOT_EVADE_HIT_MARGIN = 10;

/**
 * v2: remembers since when each hostile projectile is in flight, so a bot
 * reacts only after its reaction time. Owned by one bot controller.
 */
export class BotProjectileMemory {
  private readonly firstSeenMs = new Map<string, number>();

  observe(projectiles: readonly Readonly<ProjectileState>[], timeMs: number): void {
    const present = new Set<string>();
    for (const projectile of projectiles) {
      present.add(projectile.id);
      if (!this.firstSeenMs.has(projectile.id)) {
        this.firstSeenMs.set(projectile.id, timeMs);
      }
    }
    for (const id of this.firstSeenMs.keys()) {
      if (!present.has(id)) this.firstSeenMs.delete(id);
    }
  }

  ageMs(projectileId: string, timeMs: number): number {
    const firstSeen = this.firstSeenMs.get(projectileId);
    return firstSeen === undefined ? 0 : Math.max(0, timeMs - firstSeen);
  }

  reset(): void {
    this.firstSeenMs.clear();
  }
}

/**
 * v2: strafe segments last 700-1400 ms on every difficulty. Shorter
 * segments make a bot slow down near the middle of its path so often that
 * it is easier, not harder, to hit (measured in the duel benchmark).
 */
export const BOT_COMBAT_STRAFE_MIN_MS = 700;
export const BOT_COMBAT_STRAFE_MAX_MS = 1_400;

/**
 * v2: sideways strafing while a bot holds its combat position. Segments of
 * random length alternate left and right; a share of them, depending on the
 * difficulty, stands still instead. Owned by one bot controller.
 */
export class BotCombatStrafe {
  private lifeKey: string | null = null;
  private segment = 0;
  private segmentEndsMs = 0;
  private sign: 1 | -1 = 1;
  private moving = false;

  direction(
    actor: Readonly<ActorState>,
    target: WorldPosition,
    snapshot: WorldSnapshot,
    fairness: BotFairnessTuning,
  ): WorldPosition | null {
    const lifeKey = `${actor.id}:${actor.lifeId}`;
    if (this.lifeKey !== lifeKey) {
      this.lifeKey = lifeKey;
      this.segment = 0;
      this.sign = deterministicUnit(`${lifeKey}:strafe-sign`) < .5 ? 1 : -1;
      this.startSegment(lifeKey, snapshot.timeMs, fairness);
    } else if (snapshot.timeMs >= this.segmentEndsMs) {
      this.segment++;
      this.sign = this.sign === 1 ? -1 : 1;
      this.startSegment(lifeKey, snapshot.timeMs, fairness);
    }
    if (!this.moving) return null;
    const axis = normalize({
      x: target.x - actor.position.x,
      y: target.y - actor.position.y,
    });
    if (axis.x === 0 && axis.y === 0) return null;
    const preferred = { x: -axis.y * this.sign, y: axis.x * this.sign };
    if (directionHasClearance(actor, preferred, snapshot)) return preferred;
    // Wall, gap or arena edge ahead: turn round like a player would.
    const alternate = { x: -preferred.x, y: -preferred.y };
    if (!directionHasClearance(actor, alternate, snapshot)) return null;
    this.sign = this.sign === 1 ? -1 : 1;
    return alternate;
  }

  reset(): void {
    this.lifeKey = null;
  }

  private startSegment(
    lifeKey: string,
    timeMs: number,
    fairness: BotFairnessTuning,
  ): void {
    const key = `${lifeKey}:strafe:${this.segment}`;
    this.segmentEndsMs = timeMs + BOT_COMBAT_STRAFE_MIN_MS +
      deterministicUnit(`${key}:length`) *
        (BOT_COMBAT_STRAFE_MAX_MS - BOT_COMBAT_STRAFE_MIN_MS);
    this.moving = deterministicUnit(`${key}:moving`) < fairness.combatStrafeShare;
  }
}

/** v2 movement inputs; without them (or with legacy rules) steering is unchanged. */
export interface BotEvasionContext {
  readonly fairness: BotFairnessTuning | null;
  readonly memory: BotProjectileMemory;
  /** v2: strafe state, used while the bot holds a combat position. */
  readonly strafe?: BotCombatStrafe;
  /** v2: position of the enemy the bot holds its position against. */
  readonly holdAgainst?: WorldPosition | null;
}

export interface BotLocalSteering {
  readonly direction: WorldPosition;
  readonly overrideHold: boolean;
  readonly reason:
    | "none"
    | "avoid-ally"
    | "evade-projectile"
    | "combat-strafe"
    | "stuck-recovery";
}

export function planLocalBotSteering(
  actor: Readonly<ActorState>,
  desiredDirection: WorldPosition,
  snapshot: WorldSnapshot,
  personality: BotPersonality,
  evasion?: BotEvasionContext,
): BotLocalSteering {
  const projectileEvasion = evasion?.fairness
    ? fairProjectileEvasion(
      actor,
      snapshot,
      personality,
      evasion.fairness,
      evasion.memory,
    )
    : nearestProjectileEvasion(
      actor,
      snapshot,
      personality,
    );
  if (projectileEvasion) {
    return {
      direction: projectileEvasion,
      overrideHold: true,
      reason: "evade-projectile",
    };
  }
  if (evasion?.fairness && evasion.strafe && evasion.holdAgainst) {
    const strafe = evasion.strafe.direction(
      actor,
      evasion.holdAgainst,
      snapshot,
      evasion.fairness,
    );
    if (strafe) {
      return {
        direction: strafe,
        overrideHold: true,
        reason: "combat-strafe",
      };
    }
  }
  const allyAvoidance = nearbyAllyAvoidance(actor, snapshot);
  if (!allyAvoidance) {
    return {
      direction: { ...desiredDirection },
      overrideHold: false,
      reason: "none",
    };
  }
  return {
    direction: normalize({
      x: desiredDirection.x * .72 + allyAvoidance.x * .78,
      y: desiredDirection.y * .72 + allyAvoidance.y * .78,
    }),
    overrideHold: true,
    reason: "avoid-ally",
  };
}

function nearestProjectileEvasion(
  actor: Readonly<ActorState>,
  snapshot: WorldSnapshot,
  personality: BotPersonality,
): WorldPosition | null {
  const threat = snapshot.projectiles
    .filter((projectile) =>
      projectile.lifeState === "active" &&
      projectile.teamId !== actor.teamId &&
      projectile.weaponId !== "basic-autoshoot" &&
      projectile.weaponId !== "diagnostic-blaster"
    )
    .map((projectile) => {
      const relative = {
        x: projectile.position.x - actor.position.x,
        y: projectile.position.y - actor.position.y,
      };
      const distance = Math.hypot(relative.x, relative.y);
      const approaching =
        relative.x * projectile.velocity.x +
          relative.y * projectile.velocity.y < 0;
      return { projectile, distance, approaching };
    })
    .filter((candidate) =>
      candidate.approaching &&
      candidate.distance <=
        Math.max(110, candidate.projectile.splashRadius ?? 0) + 70
    )
    .sort((left, right) =>
      left.distance - right.distance ||
      left.projectile.id.localeCompare(right.projectile.id)
    )[0];
  if (!threat) return null;
  const velocity = normalize(threat.projectile.velocity);
  const side = personality.lateralBias;
  const preferred = {
    x: -velocity.y * side,
    y: velocity.x * side,
  };
  const alternate = {
    x: -preferred.x,
    y: -preferred.y,
  };
  return [preferred, alternate].find((direction) =>
    directionHasClearance(actor, direction, snapshot)
  ) ?? null;
}

function isEvadableHostileProjectile(
  actor: Readonly<ActorState>,
  projectile: Readonly<ProjectileState>,
): boolean {
  return projectile.lifeState === "active" &&
    projectile.teamId !== actor.teamId &&
    projectile.weaponId !== "basic-autoshoot" &&
    projectile.weaponId !== "diagnostic-blaster";
}

/**
 * v2 evasion. Unlike the legacy rule (dodge every approaching projectile
 * near the bot at once) a bot only dodges a projectile that
 * - is predicted to hit it,
 * - has been in flight for the bot's reaction time, and
 * - passed the bot's per-projectile dodge roll.
 */
function fairProjectileEvasion(
  actor: Readonly<ActorState>,
  snapshot: WorldSnapshot,
  personality: BotPersonality,
  fairness: BotFairnessTuning,
  memory: BotProjectileMemory,
): WorldPosition | null {
  const hostile = snapshot.projectiles.filter((projectile) =>
    isEvadableHostileProjectile(actor, projectile)
  );
  memory.observe(hostile, snapshot.timeMs);
  const threat = hostile
    .map((projectile) => ({
      projectile,
      distance: Math.hypot(
        projectile.position.x - actor.position.x,
        projectile.position.y - actor.position.y,
      ),
    }))
    .filter(({ projectile, distance }) =>
      distance <= Math.max(110, projectile.splashRadius ?? 0) + 70 &&
      projectileThreatens(actor, projectile) &&
      memory.ageMs(projectile.id, snapshot.timeMs) >= fairness.evadeReactionMs &&
      deterministicUnit(`${actor.id}:${actor.lifeId}:${projectile.id}:evade`) <
        fairness.evadeChance
    )
    .sort((left, right) =>
      left.distance - right.distance ||
      left.projectile.id.localeCompare(right.projectile.id)
    )[0];
  if (!threat) return null;
  const projectile = threat.projectile;
  if (projectile.lob) {
    // Leave the blast area of a lobbed grenade instead of side-stepping it.
    const away = normalize({
      x: actor.position.x - projectile.lob.target.x,
      y: actor.position.y - projectile.lob.target.y,
    });
    const escape = away.x === 0 && away.y === 0
      ? { x: personality.lateralBias, y: 0 }
      : away;
    return [
      escape,
      { x: -escape.y, y: escape.x },
      { x: escape.y, y: -escape.x },
    ].find((direction) => directionHasClearance(actor, direction, snapshot)) ??
      null;
  }
  const velocity = normalize(projectile.velocity);
  const side = personality.lateralBias;
  const preferred = { x: -velocity.y * side, y: velocity.x * side };
  const alternate = { x: -preferred.x, y: -preferred.y };
  return [preferred, alternate].find((direction) =>
    directionHasClearance(actor, direction, snapshot)
  ) ?? null;
}

/** Hit prediction for v2 evasion. */
export function projectileThreatens(
  actor: Readonly<ActorState>,
  projectile: Readonly<ProjectileState>,
): boolean {
  if (projectile.lob) {
    const landing = projectile.lob.landed ? projectile.position : projectile.lob.target;
    return Math.hypot(
      actor.position.x - landing.x,
      actor.position.y - landing.y,
    ) < (projectile.splashRadius ?? 0) + actor.radius;
  }
  if (projectile.homing?.targetActorId === actor.id) return true;
  const relative = {
    x: actor.position.x - projectile.position.x,
    y: actor.position.y - projectile.position.y,
  };
  const speedSquared = projectile.velocity.x * projectile.velocity.x +
    projectile.velocity.y * projectile.velocity.y;
  if (speedSquared <= .0001) return false;
  const closestTime = (relative.x * projectile.velocity.x +
    relative.y * projectile.velocity.y) / speedSquared;
  if (closestTime < 0) return false;
  const missX = relative.x - projectile.velocity.x * closestTime;
  const missY = relative.y - projectile.velocity.y * closestTime;
  const hitDistance = actor.radius + projectile.radius + BOT_EVADE_HIT_MARGIN +
    (projectile.splashRadius ?? 0) * .5;
  return Math.hypot(missX, missY) < hitDistance;
}

function directionHasClearance(
  actor: Readonly<ActorState>,
  direction: WorldPosition,
  snapshot: WorldSnapshot,
): boolean {
  const clearance = actor.radius + 6;
  const bounds = snapshot.geometry.bounds;
  const blockers = [
    ...snapshot.geometry.solids,
    ...snapshot.geometry.gaps,
  ];
  return [24, 48, 72].every((probeDistance) => {
    const point = {
      x: actor.position.x + direction.x * probeDistance,
      y: actor.position.y + direction.y * probeDistance,
    };
    return point.x >= bounds.minX + clearance &&
      point.x <= bounds.maxX - clearance &&
      point.y >= bounds.minY + clearance &&
      point.y <= bounds.maxY - clearance &&
      !blockers.some((rect) =>
        point.x > rect.x - clearance &&
        point.x < rect.x + rect.width + clearance &&
        point.y > rect.y - clearance &&
        point.y < rect.y + rect.height + clearance
      );
  });
}

function nearbyAllyAvoidance(
  actor: Readonly<ActorState>,
  snapshot: WorldSnapshot,
): WorldPosition | null {
  let x = 0;
  let y = 0;
  let weight = 0;
  for (const ally of snapshot.actors) {
    if (
      ally.id === actor.id ||
      ally.lifeState !== "active" ||
      ally.teamId !== actor.teamId
    ) {
      continue;
    }
    const deltaX = actor.position.x - ally.position.x;
    const deltaY = actor.position.y - ally.position.y;
    const distance = Math.hypot(deltaX, deltaY);
    const separationDistance = Math.max(64, actor.radius + ally.radius + 26);
    if (distance >= separationDistance) continue;
    const influence = 1 - distance / separationDistance;
    if (distance <= .001) {
      x += actor.id.localeCompare(ally.id) < 0 ? -1 : 1;
      weight += 1;
      continue;
    }
    x += deltaX / distance * influence;
    y += deltaY / distance * influence;
    weight += influence;
  }
  return weight > 0 ? normalize({ x, y }) : null;
}

function normalize(vector: WorldPosition): WorldPosition {
  const length = Math.hypot(vector.x, vector.y);
  return length > .0001
    ? { x: vector.x / length, y: vector.y / length }
    : { x: 0, y: 0 };
}
