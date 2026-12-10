import type { ArenaTeamSlot } from "../spawning";

export type BotDifficultyId = "casual" | "normal" | "strong";

/**
 * Bot rule set. `legacy` is the shipped behaviour; `v2` holds the fairness
 * changes of milestone M1 and is only active through the lab switch until the
 * owner playtest accepts it.
 */
export type BotRulesVersion = "legacy" | "v2";

export const BOT_RULES_VERSIONS: readonly BotRulesVersion[] = ["legacy", "v2"];

export function isBotRulesVersion(value: unknown): value is BotRulesVersion {
  return value === "legacy" || value === "v2";
}

/**
 * Fairness tuning of the M1 bot rules (`v2`). Legacy profiles carry `null`,
 * so every fairness change is skipped and the shipped behaviour stays
 * bit-identical.
 */
export interface BotFairnessTuning {
  /**
   * The bot keeps one active weapon like a human holding one trigger. It
   * switches early only when that weapon cannot be used; otherwise it waits
   * this long before switching to a clearly better weapon.
   */
  readonly weaponHoldMinMs: number;
  /**
   * Chance to dodge a projectile that would hit. Decided once per projectile,
   * deterministically, so a bot sometimes simply gets hit.
   */
  readonly evadeChance: number;
  /** A projectile must have been in flight this long before the bot reacts. */
  readonly evadeReactionMs: number;
  /**
   * Maximum aim error of pulse, shard and disc in radians. The actual error
   * grows with the target's sideways speed and its distance.
   */
  readonly directAimErrorRad: number;
  /** Share of the target's movement that the bot leads with pulse and disc. */
  readonly directLeadFactor: number;
  /** Maximum distance a lobbed grenade lands from the aimed point. */
  readonly grenadeScatterPx: number;
  /**
   * After losing sight of a target for more than 400 ms, this share of the
   * reaction time applies again before the bot fires.
   */
  readonly reacquireReactionShare: number;
  /**
   * Share of combat-hold time the bot strafes sideways instead of standing
   * still. Humans strafe while trading shots; legacy bots stand.
   */
  readonly combatStrafeShare: number;
  /**
   * Range in which a bot senses an enemy without line of sight (footsteps).
   * Legacy: 165 px on every difficulty.
   */
  readonly proximitySenseRange: number;
}

export interface BotDifficultyProfile {
  readonly id: BotDifficultyId;
  readonly rules: BotRulesVersion;
  readonly fairness: BotFairnessTuning | null;
  readonly reactionMs: number;
  readonly intentCommitMs: number;
  readonly targetCommitMs: number;
  readonly aimJitterMultiplier: number;
  readonly predictionMultiplier: number;
  readonly awarenessRange: number;
  readonly pickupAwarenessRange: number;
  readonly healthSeekRatio: number;
  readonly armorSeekRatio: number;
  readonly weaponReserveRatio: number;
  readonly resourceDiscipline: number;
  readonly canUseJumpLinks: boolean;
  readonly jumpCostMultiplier: number;
  readonly landmarkRouteMode: "none" | "central" | "distributed";
  readonly coordinatesCombatTargets: boolean;
  readonly coordinatesObjectives: boolean;
  readonly coordinatesPickups: boolean;
}

export interface BotPersonality {
  readonly aggression: number;
  readonly objectiveFocus: number;
  readonly selfPreservation: number;
  readonly teamwork: number;
  readonly lateralBias: number;
}

export type BotArchetypeId =
  | "assault"
  | "guardian"
  | "objective"
  | "all-rounder";

export const BOT_ARCHETYPE_PERSONALITIES: Readonly<
  Record<BotArchetypeId, Omit<BotPersonality, "lateralBias">>
> = {
  assault: {
    aggression: .92,
    objectiveFocus: .52,
    selfPreservation: .3,
    teamwork: .56,
  },
  guardian: {
    aggression: .4,
    objectiveFocus: .68,
    selfPreservation: .92,
    teamwork: .86,
  },
  objective: {
    aggression: .58,
    objectiveFocus: .96,
    selfPreservation: .58,
    teamwork: .82,
  },
  "all-rounder": {
    aggression: .68,
    objectiveFocus: .74,
    selfPreservation: .66,
    teamwork: .72,
  },
};

export const BOT_DIFFICULTY_PROFILES: Readonly<
  Record<BotDifficultyId, BotDifficultyProfile>
> = {
  casual: {
    id: "casual",
    rules: "legacy",
    fairness: null,
    reactionMs: 480,
    intentCommitMs: 900,
    targetCommitMs: 1_150,
    aimJitterMultiplier: 1.65,
    predictionMultiplier: .55,
    awarenessRange: 780,
    pickupAwarenessRange: 420,
    healthSeekRatio: .32,
    armorSeekRatio: 0,
    weaponReserveRatio: 0,
    resourceDiscipline: .64,
    canUseJumpLinks: false,
    jumpCostMultiplier: 1,
    landmarkRouteMode: "none",
    coordinatesCombatTargets: false,
    coordinatesObjectives: false,
    coordinatesPickups: false,
  },
  normal: {
    id: "normal",
    rules: "legacy",
    fairness: null,
    reactionMs: 300,
    intentCommitMs: 700,
    targetCommitMs: 950,
    aimJitterMultiplier: 1,
    predictionMultiplier: .82,
    awarenessRange: 940,
    pickupAwarenessRange: 760,
    healthSeekRatio: .58,
    armorSeekRatio: .45,
    weaponReserveRatio: .05,
    resourceDiscipline: 1,
    canUseJumpLinks: true,
    jumpCostMultiplier: 1.28,
    landmarkRouteMode: "central",
    coordinatesCombatTargets: true,
    coordinatesObjectives: true,
    coordinatesPickups: false,
  },
  strong: {
    id: "strong",
    rules: "legacy",
    fairness: null,
    reactionMs: 180,
    intentCommitMs: 520,
    targetCommitMs: 720,
    aimJitterMultiplier: .62,
    predictionMultiplier: 1,
    awarenessRange: 1_150,
    pickupAwarenessRange: 1_100,
    healthSeekRatio: .78,
    armorSeekRatio: .7,
    weaponReserveRatio: .5,
    resourceDiscipline: 1.24,
    canUseJumpLinks: true,
    jumpCostMultiplier: .44,
    landmarkRouteMode: "distributed",
    coordinatesCombatTargets: true,
    coordinatesObjectives: true,
    coordinatesPickups: true,
  },
};

/** M1 fairness values per difficulty (implementation plan, PR 4–7). */
export const BOT_FAIRNESS_V2: Readonly<Record<BotDifficultyId, BotFairnessTuning>> = {
  casual: {
    weaponHoldMinMs: 1_200,
    evadeChance: .15,
    evadeReactionMs: 450,
    directAimErrorRad: 0.1571, // 9°
    directLeadFactor: .2,
    grenadeScatterPx: 70,
    reacquireReactionShare: 1,
    combatStrafeShare: .5,
    proximitySenseRange: 0,
  },
  normal: {
    weaponHoldMinMs: 800,
    evadeChance: .45,
    evadeReactionMs: 300,
    directAimErrorRad: 0.0873, // 5°
    directLeadFactor: .6,
    grenadeScatterPx: 45,
    reacquireReactionShare: .6,
    combatStrafeShare: .75,
    proximitySenseRange: 80,
  },
  strong: {
    weaponHoldMinMs: 500,
    evadeChance: .75,
    evadeReactionMs: 180,
    directAimErrorRad: 0.0436, // 2.5°
    directLeadFactor: .9,
    grenadeScatterPx: 25,
    reacquireReactionShare: .4,
    combatStrafeShare: .9,
    proximitySenseRange: 120,
  },
};

/** M1 profiles: the legacy profiles plus the fairness tuning. */
export const BOT_DIFFICULTY_PROFILES_V2: Readonly<
  Record<BotDifficultyId, BotDifficultyProfile>
> = {
  // v2 sight ranges stay close to what a player sees on screen.
  casual: {
    ...BOT_DIFFICULTY_PROFILES.casual,
    rules: "v2",
    awarenessRange: 650,
    fairness: BOT_FAIRNESS_V2.casual,
  },
  normal: {
    ...BOT_DIFFICULTY_PROFILES.normal,
    rules: "v2",
    awarenessRange: 820,
    fairness: BOT_FAIRNESS_V2.normal,
  },
  strong: {
    ...BOT_DIFFICULTY_PROFILES.strong,
    rules: "v2",
    awarenessRange: 950,
    fairness: BOT_FAIRNESS_V2.strong,
  },
};

export function resolveBotDifficultyProfile(
  difficultyId: BotDifficultyId,
  rules: BotRulesVersion = "legacy",
): BotDifficultyProfile {
  return rules === "v2"
    ? BOT_DIFFICULTY_PROFILES_V2[difficultyId]
    : BOT_DIFFICULTY_PROFILES[difficultyId];
}

export function createBotPersonality(
  actorId: string,
  slot: ArenaTeamSlot = 1,
): BotPersonality {
  return {
    aggression: trait(actorId, "aggression", .42, .76),
    objectiveFocus: trait(actorId, "objective", .5, .86),
    selfPreservation: trait(actorId, "survival", .38, .74),
    teamwork: trait(actorId, "teamwork", .48, .88),
    lateralBias: slot % 2 === 0 ? 1 : -1,
  };
}

export function createBotArchetypePersonality(
  archetypeId: BotArchetypeId,
  slot: ArenaTeamSlot = 1,
): BotPersonality {
  return {
    ...BOT_ARCHETYPE_PERSONALITIES[archetypeId],
    lateralBias: slot % 2 === 0 ? 1 : -1,
  };
}

export function isBotArchetypeId(value: unknown): value is BotArchetypeId {
  return typeof value === "string" && value in BOT_ARCHETYPE_PERSONALITIES;
}

function trait(
  actorId: string,
  key: string,
  minimum: number,
  maximum: number,
): number {
  return minimum + deterministicUnit(`${actorId}:${key}`) *
    (maximum - minimum);
}

function deterministicUnit(key: string): number {
  let hash = 2166136261;
  for (let index = 0; index < key.length; index += 1) {
    hash ^= key.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 0xffffffff;
}
