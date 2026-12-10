import type { ActorState, WorldPosition } from "../actors";
import type { CoreActionIntent } from "../input";
import type { WorldRect, WorldSnapshot } from "../world";
import {
  V2_BOT_COMBAT_CONFIG,
  type BotCombatConfig,
} from "./BotCombatConfig";
import type { ArenaWeaponId } from "../weapons";
import { DIRECT_PROJECTILE_SPEEDS } from "../combat";
import {
  deterministicSignedUnit,
  deterministicUnit,
} from "./botDeterministicRandom";
import {
  assessCombatOpportunity,
  BOT_WEAPON_READY_SCORE_BONUS,
  distanceBetween,
  hasLineOfSight,
  type BotWeaponOpportunity,
} from "./BotCombatOpportunity";
import {
  BOT_DIFFICULTY_PROFILES,
  type BotDifficultyProfile,
  type BotFairnessTuning,
} from "./BotDifficulty";

type BotWeaponId = ArenaWeaponId;

export { distanceBetween, hasLineOfSight } from "./BotCombatOpportunity";

/** v2: a held weapon is replaced early only by a clearly better one. */
export const BOT_WEAPON_SWITCH_SCORE_MARGIN = .08;
/** v2: sight lost for longer than this costs reaction time again. */
export const BOT_REACQUIRE_AFTER_MS = 400;
/** v2: sideways target speed at which the aim error reaches its maximum. */
const AIM_ERROR_FULL_LATERAL_SPEED = 228;
/** v2: distance at which the aim error reaches its maximum. */
const AIM_ERROR_FULL_DISTANCE = 600;
/** v2: longest lead the bot computes for pulse and disc. */
const DIRECT_MAX_LEAD_SECONDS = .8;

export class TdmBotCombatController {
  private targetReactionRemainingMs = 0;
  private reactionTargetKey: string | null = null;
  private rocketDecisionCooldownMs = 0;
  private railReactionRemainingMs = 0;
  private railTargetKey: string | null = null;
  private railShotSequence = 0;
  private rocketShotSequence = 0;
  private activeWeaponId: BotWeaponId | null = null;
  private activeWeaponHeldMs = 0;
  private activeWeaponLifeKey: string | null = null;
  private lineOfSightLostMs = 0;
  private directShotSequence = 0;

  constructor(
    private readonly config: BotCombatConfig = V2_BOT_COMBAT_CONFIG,
    private readonly difficulty: BotDifficultyProfile =
      BOT_DIFFICULTY_PROFILES.normal,
  ) {}

  readAction(
    actor: Readonly<ActorState>,
    target: Readonly<ActorState>,
    snapshot: WorldSnapshot,
    deltaMs: number,
    targetPerceived = true,
  ): CoreActionIntent | null {
    this.rocketDecisionCooldownMs = Math.max(
      0,
      this.rocketDecisionCooldownMs - Math.max(0, deltaMs),
    );
    if (this.difficulty.fairness) this.updateActiveWeapon(actor, deltaMs);
    const lineOfSight = hasLineOfSight(
      actor.position,
      target.position,
      snapshot.geometry.solids,
    );
    if (
      !targetPerceived ||
      actor.lifeState !== "active" ||
      target.lifeState !== "active" ||
      !actor.teamId ||
      !target.teamId ||
      actor.teamId === target.teamId
    ) {
      this.resetReactionTarget();
      this.resetRailTarget();
      return null;
    }

    this.updateReactionTarget(target, deltaMs);
    if (this.difficulty.fairness) {
      this.updateReacquireReaction(lineOfSight, deltaMs, this.difficulty.fairness);
    }
    if (lineOfSight) this.updateRailTarget(target, deltaMs);
    else this.resetRailTarget();
    if (this.targetReactionRemainingMs > 0) return null;
    const directAim = directionBetween(actor.position, target.position);
    const distance = distanceBetween(actor.position, target.position);
    const weaponId = this.chooseWeapon(
      actor,
      target,
      snapshot,
    );
    if (!weaponId) {
      return null;
    }
    if (weaponId === "rocket") {
      this.rocketDecisionCooldownMs = this.config.rocketDecisionCooldownMs;
    }
    const fairness = this.difficulty.fairness;
    const direction = weaponId === "rail"
      ? this.createRailAim(actor, target, directAim, distance)
      : weaponId === "rocket"
      ? this.createRocketAim(actor, target, snapshot)
      : fairness &&
          (weaponId === "pulse" || weaponId === "disc" || weaponId === "shard")
      ? this.createDirectAim(actor, target, weaponId, fairness)
      : directAim;
    return {
      action: "fireWeapon",
      phase: "pressed",
      actorId: actor.id,
      direction,
      payload: weaponId === "grenade"
        ? {
          weaponId,
          targetPosition: fairness
            ? this.scatterGrenadeTarget(actor, target, fairness)
            : { ...target.position },
        }
        : { weaponId },
    };
  }

  reset(): void {
    this.resetReactionTarget();
    this.rocketDecisionCooldownMs = 0;
    this.resetRailTarget();
    this.railShotSequence = 0;
    this.rocketShotSequence = 0;
    this.activeWeaponId = null;
    this.activeWeaponHeldMs = 0;
    this.activeWeaponLifeKey = null;
    this.lineOfSightLostMs = 0;
    this.directShotSequence = 0;
  }

  /**
   * v2: the target memory keeps a bot locked on for 1.25 s after losing
   * sight. When sight returns after more than 400 ms, part of the reaction
   * time applies again instead of an instant shot.
   */
  private updateReacquireReaction(
    lineOfSight: boolean,
    deltaMs: number,
    fairness: BotFairnessTuning,
  ): void {
    if (!lineOfSight) {
      this.lineOfSightLostMs += Math.max(0, deltaMs);
      return;
    }
    if (this.lineOfSightLostMs > BOT_REACQUIRE_AFTER_MS) {
      this.targetReactionRemainingMs = Math.max(
        this.targetReactionRemainingMs,
        this.difficulty.reactionMs * fairness.reacquireReactionShare,
      );
    }
    this.lineOfSightLostMs = 0;
  }

  /**
   * v2 aim for pulse, shard and disc: partial lead (pulse and disc only) and
   * an error that grows with the target's sideways speed and distance.
   */
  private createDirectAim(
    actor: Readonly<ActorState>,
    target: Readonly<ActorState>,
    weaponId: "pulse" | "disc" | "shard",
    fairness: BotFairnessTuning,
  ): WorldPosition {
    const sequence = this.directShotSequence++;
    const leadSeconds = weaponId === "shard"
      ? 0
      : interceptTimeSeconds(
        actor.position,
        target.position,
        target.velocity,
        DIRECT_PROJECTILE_SPEEDS[weaponId],
        DIRECT_MAX_LEAD_SECONDS,
      ) * fairness.directLeadFactor;
    const aimPoint = {
      x: target.position.x + target.velocity.x * leadSeconds,
      y: target.position.y + target.velocity.y * leadSeconds,
    };
    const aim = directionBetween(actor.position, aimPoint);
    const toTarget = directionBetween(actor.position, target.position);
    const lateralSpeed = Math.abs(
      target.velocity.x * toTarget.y - target.velocity.y * toTarget.x,
    );
    const distance = distanceBetween(actor.position, target.position);
    const amplitude = fairness.directAimErrorRad *
      (.4 + .6 * clamp01(lateralSpeed / AIM_ERROR_FULL_LATERAL_SPEED)) *
      (.6 + .4 * clamp01(distance / AIM_ERROR_FULL_DISTANCE));
    const sample = deterministicSignedUnit(
      `${actor.id}:${actor.lifeId}:${target.id}:${target.lifeId}:${sequence}:direct`,
    );
    return rotateDirection(aim, sample * amplitude);
  }

  /** v2: a lobbed grenade lands somewhere within grenadeScatterPx of the target. */
  private scatterGrenadeTarget(
    actor: Readonly<ActorState>,
    target: Readonly<ActorState>,
    fairness: BotFairnessTuning,
  ): WorldPosition {
    const sequence = this.directShotSequence++;
    const key = `${actor.id}:${actor.lifeId}:${target.id}:${target.lifeId}:${sequence}:grenade`;
    const angle = deterministicUnit(`${key}:angle`) * Math.PI * 2;
    const radius = fairness.grenadeScatterPx * Math.sqrt(deterministicUnit(`${key}:radius`));
    return {
      x: target.position.x + Math.cos(angle) * radius,
      y: target.position.y + Math.sin(angle) * radius,
    };
  }

  /** v2: the weapon the bot currently holds (null before the first choice). */
  get activeWeapon(): BotWeaponId | null {
    return this.activeWeaponId;
  }

  private updateActiveWeapon(
    actor: Readonly<ActorState>,
    deltaMs: number,
  ): void {
    const lifeKey = `${actor.id}:${actor.lifeId}`;
    if (this.activeWeaponLifeKey !== lifeKey) {
      this.activeWeaponLifeKey = lifeKey;
      this.activeWeaponId = null;
      this.activeWeaponHeldMs = 0;
      return;
    }
    this.activeWeaponHeldMs += Math.max(0, deltaMs);
  }

  private updateReactionTarget(
    target: Readonly<ActorState>,
    deltaMs: number,
  ): void {
    const targetKey = `${target.id}:${target.lifeId}`;
    if (this.reactionTargetKey !== targetKey) {
      this.reactionTargetKey = targetKey;
      this.targetReactionRemainingMs = this.difficulty.reactionMs;
    }
    this.targetReactionRemainingMs = Math.max(
      0,
      this.targetReactionRemainingMs - Math.max(0, deltaMs),
    );
  }

  private resetReactionTarget(): void {
    this.reactionTargetKey = null;
    this.targetReactionRemainingMs = 0;
  }

  private updateRailTarget(
    target: Readonly<ActorState>,
    deltaMs: number,
  ): void {
    const targetKey = `${target.id}:${target.lifeId}`;
    if (this.railTargetKey !== targetKey) {
      this.railTargetKey = targetKey;
      this.railReactionRemainingMs = this.config.railReactionMs *
        this.difficulty.reactionMs /
        BOT_DIFFICULTY_PROFILES.normal.reactionMs;
      return;
    }
    this.railReactionRemainingMs = Math.max(
      0,
      this.railReactionRemainingMs - Math.max(0, deltaMs),
    );
  }

  private resetRailTarget(): void {
    this.railTargetKey = null;
    this.railReactionRemainingMs = 0;
  }

  private createRailAim(
    actor: Readonly<ActorState>,
    target: Readonly<ActorState>,
    directAim: WorldPosition,
    distance: number,
  ): WorldPosition {
    const sample = deterministicSignedUnit(
      `${actor.id}:${actor.lifeId}:${target.id}:${target.lifeId}:${this.railShotSequence}`,
    );
    this.railShotSequence++;
    const longRangeProgress = clamp01(
      (distance - this.config.railPreferredMinRange) /
        Math.max(1, this.config.railRange - this.config.railPreferredMinRange),
    );
    const jitterMultiplier = 1 + longRangeProgress *
      (this.config.railLongRangeJitterMultiplier - 1);
    return rotateDirection(
      directAim,
      sample *
        this.config.railAimJitterRadians *
        jitterMultiplier *
        this.difficulty.aimJitterMultiplier,
    );
  }

  private createRocketAim(
    actor: Readonly<ActorState>,
    target: Readonly<ActorState>,
    snapshot: WorldSnapshot,
  ): WorldPosition {
    const sequence = this.rocketShotSequence++;
    const leadSeconds = interceptTimeSeconds(
      actor.position,
      target.position,
      target.velocity,
      this.config.rocketProjectileSpeed,
      this.config.rocketMaxLeadMs / 1000,
    );
    const predictedTarget = {
      x: target.position.x +
        target.velocity.x * leadSeconds * this.difficulty.predictionMultiplier,
      y: target.position.y +
        target.velocity.y * leadSeconds * this.difficulty.predictionMultiplier,
    };
    const surfaceSample = deterministicSignedUnit(
      `${actor.id}:${actor.lifeId}:${target.id}:${target.lifeId}:${sequence}:surface`,
    );
    const surfaceTarget = surfaceSample >
        1 - this.config.rocketSurfaceAimChance * 2
      ? nearestRocketSurfacePoint(
        actor.position,
        predictedTarget,
        target.radius,
        snapshot.geometry.solids,
        this.config.rocketSplashRadius,
      )
      : null;
    const aim = directionBetween(
      actor.position,
      surfaceTarget ?? predictedTarget,
    );
    const jitterSample = deterministicSignedUnit(
      `${actor.id}:${actor.lifeId}:${target.id}:${target.lifeId}:${sequence}:jitter`,
    );
    return rotateDirection(
      aim,
      jitterSample *
        this.config.rocketAimJitterRadians *
        this.difficulty.aimJitterMultiplier,
    );
  }

  private chooseWeapon(
    actor: Readonly<ActorState>,
    target: Readonly<ActorState>,
    snapshot: WorldSnapshot,
  ): BotWeaponId | null {
    const assessment = assessCombatOpportunity(
      actor,
      target,
      snapshot,
      this.config,
    );
    if (this.difficulty.fairness) {
      return this.chooseHeldWeapon(
        assessment.opportunities,
        this.difficulty.fairness,
      );
    }
    const readyOpportunities = assessment.opportunities.filter((opportunity) =>
      opportunity.ready &&
      opportunity.geometryAllowsShot &&
      opportunity.inTacticalRange
    );
    if (
      readyOpportunities[0]?.weaponId === "rail" &&
      this.railReactionRemainingMs > 0
    ) {
      return null;
    }
    return readyOpportunities.find((opportunity) =>
      (
        opportunity.weaponId !== "rocket" ||
        this.rocketDecisionCooldownMs <= 0
      )
    )?.weaponId ?? null;
  }

  /**
   * v2 weapon rule: one active weapon at a time. The bot fires it whenever it
   * is ready and otherwise waits; it does not fill the cooldown with another
   * weapon. It switches when the active weapon is unusable (no ammo, no shot,
   * out of tactical range) or, after `weaponHoldMinMs`, when another weapon
   * scores clearly higher.
   */
  private chooseHeldWeapon(
    opportunities: readonly BotWeaponOpportunity[],
    fairness: BotFairnessTuning,
  ): BotWeaponId | null {
    const usable = opportunities.filter((opportunity) =>
      opportunity.hasAmmo &&
      opportunity.geometryAllowsShot &&
      opportunity.inTacticalRange
    );
    const best = [...usable].sort((left, right) =>
      heldWeaponScore(right) - heldWeaponScore(left) ||
      left.weaponId.localeCompare(right.weaponId)
    )[0] ?? null;
    const active = usable.find((opportunity) =>
      opportunity.weaponId === this.activeWeaponId
    ) ?? null;
    const chosen = !active
      ? best
      : best &&
          best.weaponId !== active.weaponId &&
          this.activeWeaponHeldMs >= fairness.weaponHoldMinMs &&
          heldWeaponScore(best) - heldWeaponScore(active) >=
            BOT_WEAPON_SWITCH_SCORE_MARGIN
      ? best
      : active;
    if (!chosen) return null;
    if (chosen.weaponId !== this.activeWeaponId) {
      this.activeWeaponId = chosen.weaponId;
      this.activeWeaponHeldMs = 0;
    }
    if (!chosen.ready) return null;
    if (chosen.weaponId === "rail" && this.railReactionRemainingMs > 0) {
      return null;
    }
    if (chosen.weaponId === "rocket" && this.rocketDecisionCooldownMs > 0) {
      return null;
    }
    return chosen.weaponId;
  }
}

/** Weapon fit without the bonus for being ready this frame. */
function heldWeaponScore(opportunity: BotWeaponOpportunity): number {
  return opportunity.score -
    (opportunity.ready ? BOT_WEAPON_READY_SCORE_BONUS : 0);
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function interceptTimeSeconds(
  origin: WorldPosition,
  target: WorldPosition,
  velocity: WorldPosition,
  projectileSpeed: number,
  maximum: number,
): number {
  const rx = target.x - origin.x;
  const ry = target.y - origin.y;
  const a = velocity.x * velocity.x + velocity.y * velocity.y -
    projectileSpeed * projectileSpeed;
  const b = 2 * (rx * velocity.x + ry * velocity.y);
  const c = rx * rx + ry * ry;
  let time = Math.sqrt(c) / Math.max(1, projectileSpeed);
  if (Math.abs(a) < .000001) {
    if (Math.abs(b) > .000001) {
      const linear = -c / b;
      if (linear > 0) time = linear;
    }
  } else {
    const discriminant = b * b - 4 * a * c;
    if (discriminant >= 0) {
      const root = Math.sqrt(discriminant);
      const first = (-b - root) / (2 * a);
      const second = (-b + root) / (2 * a);
      const positive = [first, second].filter((value) => value > 0);
      if (positive.length > 0) time = Math.min(...positive);
    }
  }
  return Math.max(0, Math.min(maximum, time));
}

function nearestRocketSurfacePoint(
  origin: WorldPosition,
  target: WorldPosition,
  targetRadius: number,
  solids: readonly WorldRect[],
  splashRadius: number,
): WorldPosition | null {
  const maximumSurfaceDistance = Math.max(
    0,
    splashRadius - targetRadius - 4,
  );
  let best: { readonly point: WorldPosition; readonly distance: number } | null =
    null;
  for (const solid of solids) {
    const point = {
      x: Math.max(solid.x, Math.min(solid.x + solid.width, target.x)),
      y: Math.max(solid.y, Math.min(solid.y + solid.height, target.y)),
    };
    const targetDistance = distanceBetween(point, target);
    if (
      targetDistance <= .0001 ||
      targetDistance > maximumSurfaceDistance ||
      solids.some((other) =>
        other.id !== solid.id &&
        lineIntersectsRect(origin, point, other)
      )
    ) {
      continue;
    }
    if (!best || targetDistance < best.distance) {
      best = { point, distance: targetDistance };
    }
  }
  return best?.point ?? null;
}

function rotateDirection(
  direction: WorldPosition,
  angle: number,
): WorldPosition {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return {
    x: direction.x * cos - direction.y * sin,
    y: direction.x * sin + direction.y * cos,
  };
}

export function directionBetween(
  from: WorldPosition,
  to: WorldPosition,
): WorldPosition {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  return length > .0001 ? { x: dx / length, y: dy / length } : { x: 0, y: 0 };
}

function lineIntersectsRect(
  from: WorldPosition,
  to: WorldPosition,
  rect: WorldRect,
): boolean {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  let near = 0;
  let far = 1;
  for (const [origin, direction, min, max] of [
    [from.x, dx, rect.x, rect.x + rect.width],
    [from.y, dy, rect.y, rect.y + rect.height],
  ] as const) {
    if (Math.abs(direction) < .0001) {
      if (origin < min || origin > max) {
        return false;
      }
      continue;
    }
    const first = (min - origin) / direction;
    const second = (max - origin) / direction;
    near = Math.max(near, Math.min(first, second));
    far = Math.min(far, Math.max(first, second));
    if (near > far) {
      return false;
    }
  }
  return far >= 0 && near <= 1;
}
