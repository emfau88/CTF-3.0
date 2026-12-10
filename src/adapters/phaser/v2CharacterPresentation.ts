import type { ActorState } from "../../core";
import type { V2PlayerSkinId } from "../../v2Route";

export type V2CharacterDirection = "down" | "right" | "up" | "left";
export type V2CharacterAnimationState = "idle" | "walk" | "jump";

export interface V2CharacterOrigin {
  readonly x: number;
  readonly y: number;
}

export interface V2CharacterPresentation {
  readonly kind: "animated-skin";
  readonly texture: string;
  readonly initialFrame: number;
  readonly scale: number;
  readonly origin: V2CharacterOrigin;
  readonly skin: V2CharacterSkinConfig;
}

export interface V2CharacterRosterPresentation {
  readonly blueBotSkinIds?: readonly V2PlayerSkinId[];
  readonly redSkinIds?: readonly V2PlayerSkinId[];
}

export interface V2CharacterSkinConfig {
  readonly id: V2PlayerSkinId;
  readonly texture: string;
  readonly scale: number;
  readonly columns: number;
  readonly origin: V2CharacterOrigin;
  readonly idleColumns: readonly number[];
  readonly walkColumns: readonly number[];
  readonly walkColumnsByDirection?: Partial<
    Record<V2CharacterDirection, readonly number[]>
  >;
  readonly jumpColumns: readonly number[];
  readonly idleFrameRate: number;
  readonly walkFrameRate: number;
  readonly jumpFrameRate: number;
}

export const V2_CHARACTER_DIRECTIONS: readonly V2CharacterDirection[] = [
  "down",
  "right",
  "up",
  "left",
];

export const V2_CHARACTER_SKINS: Record<V2PlayerSkinId, V2CharacterSkinConfig> = {
  "briarhorn": sixColumnSkin(
    "briarhorn",
    "briarhornRunner",
    .55,
  ),
  "ax9-mantis": sixColumnSkin(
    "ax9-mantis",
    "ax9MantisRunner",
    .56,
  ),
  "null-courier": sixColumnSkin(
    "null-courier",
    "nullCourierRunner",
    .56,
    { down: [1, 2, 3, 2] },
  ),
  "aegis-vanguard": sixColumnSkin(
    "aegis-vanguard",
    "aegisVanguardRunner",
    .55,
  ),
  "alien-runner": sixColumnSkin(
    "alien-runner",
    "xenoRunner",
    .58,
  ),
  "volt-hound": sixColumnSkin(
    "volt-hound",
    "voltHoundRunner",
    .55,
  ),
  "mirejaw": sixColumnSkin(
    "mirejaw",
    "mirejawRunner",
    .52,
  ),
  "scrapwing": sixColumnSkin(
    "scrapwing",
    "scrapwingRunner",
    .56,
  ),
  "prism-bastion": sixColumnSkin(
    "prism-bastion",
    "prismBastionRunner",
    .52,
  ),
};

const DEFAULT_BLUE_BOT_SKINS: readonly V2PlayerSkinId[] = [
  "prism-bastion",
  "briarhorn",
  "null-courier",
];
const DEFAULT_RED_SKINS: readonly V2PlayerSkinId[] = [
  "mirejaw",
  "scrapwing",
  "volt-hound",
  "ax9-mantis",
];

export function requiredV2CharacterSkinIds(
  teamSize: number,
  playerSkinId: V2PlayerSkinId,
  rosterPresentation?: V2CharacterRosterPresentation,
): readonly V2PlayerSkinId[] {
  const skinIds: V2PlayerSkinId[] = [playerSkinId];
  for (let rosterIndex = 0; rosterIndex < teamSize - 1; rosterIndex += 1) {
    skinIds.push(
      rosterPresentation?.blueBotSkinIds?.[rosterIndex] ??
        DEFAULT_BLUE_BOT_SKINS[rosterIndex % DEFAULT_BLUE_BOT_SKINS.length],
    );
  }
  for (let rosterIndex = 0; rosterIndex < teamSize; rosterIndex += 1) {
    skinIds.push(
      rosterPresentation?.redSkinIds?.[rosterIndex] ??
        DEFAULT_RED_SKINS[rosterIndex % DEFAULT_RED_SKINS.length],
    );
  }
  return [...new Set(skinIds)];
}

function sixColumnSkin(
  id: V2PlayerSkinId,
  texture: string,
  scale: number,
  walkColumnsByDirection?: Partial<
    Record<V2CharacterDirection, readonly number[]>
  >,
): V2CharacterSkinConfig {
  return {
    id,
    texture,
    scale,
    columns: 6,
    origin: { x: .5, y: .5 },
    idleColumns: [0],
    walkColumns: [1, 2, 3, 4],
    walkColumnsByDirection,
    jumpColumns: [5],
    idleFrameRate: 1,
    walkFrameRate: 9,
    jumpFrameRate: 1,
  };
}

export function resolveV2CharacterPresentation(
  actor: Readonly<ActorState>,
  playerSkinId: V2PlayerSkinId,
  rosterPresentation?: V2CharacterRosterPresentation,
): V2CharacterPresentation {
  const skinId = resolveV2CharacterSkinId(
    actor,
    playerSkinId,
    rosterPresentation,
  );
  const skin = V2_CHARACTER_SKINS[skinId];
  return {
    kind: "animated-skin",
    texture: skin.texture,
    initialFrame: v2CharacterFrame(skin, actor, "idle"),
    scale: skin.scale,
    origin: skin.origin,
    skin,
  };
}

function resolveV2CharacterSkinId(
  actor: Readonly<ActorState>,
  playerSkinId: V2PlayerSkinId,
  rosterPresentation?: V2CharacterRosterPresentation,
): V2PlayerSkinId {
  if (actor.id === "blue-player") {
    return playerSkinId;
  }
  if (actor.teamId === "blue") {
    const rosterIndex = Math.max(0, actorRosterSlot(actor.id) - 2);
    const assignedSkinId = rosterPresentation?.blueBotSkinIds?.[rosterIndex];
    if (assignedSkinId) return assignedSkinId;
    return DEFAULT_BLUE_BOT_SKINS[
      rosterIndex % DEFAULT_BLUE_BOT_SKINS.length
    ];
  }
  if (actor.teamId === "red") {
    const rosterIndex = actorRosterSlot(actor.id) - 1;
    const assignedSkinId = rosterPresentation?.redSkinIds?.[rosterIndex];
    if (assignedSkinId) return assignedSkinId;
    return DEFAULT_RED_SKINS[rosterIndex % DEFAULT_RED_SKINS.length];
  }
  return playerSkinId;
}

function actorRosterSlot(actorId: string): number {
  const match = actorId.match(/-(\d+)$/);
  return match ? Math.max(1, Number(match[1])) : 1;
}

export function v2CharacterAnimationState(
  actor: Readonly<ActorState>,
): V2CharacterAnimationState {
  if (actor.lifeState === "active" && actor.jump.height > 1) {
    return "jump";
  }
  return actor.lifeState === "active" &&
      Math.hypot(actor.velocity.x, actor.velocity.y) > 8
    ? "walk"
    : "idle";
}

export function v2CharacterFrame(
  skin: V2CharacterSkinConfig,
  actor: Readonly<ActorState>,
  state: V2CharacterAnimationState,
  direction: V2CharacterDirection = v2CharacterDirection(actor),
): number {
  const columns = v2CharacterColumns(skin, state, direction);
  return v2CharacterDirectionRow(direction) * skin.columns +
    (columns[0] ?? 0);
}

export function v2CharacterAnimationKey(
  skin: V2CharacterSkinConfig,
  direction: V2CharacterDirection,
  state: V2CharacterAnimationState,
): string {
  return `${skin.id}-${direction}-${state}`;
}

export function v2CharacterColumns(
  skin: V2CharacterSkinConfig,
  state: V2CharacterAnimationState,
  direction?: V2CharacterDirection,
): readonly number[] {
  if (state === "walk") {
    return direction
      ? skin.walkColumnsByDirection?.[direction] ?? skin.walkColumns
      : skin.walkColumns;
  }
  if (state === "jump") return skin.jumpColumns;
  return skin.idleColumns;
}

export function v2CharacterDirection(
  actor: Readonly<ActorState>,
): V2CharacterDirection {
  const direction = actor.lastMoveDirection;
  return Math.abs(direction.x) >= Math.abs(direction.y)
    ? direction.x >= 0 ? "right" : "left"
    : direction.y >= 0 ? "down" : "up";
}

/** Below this speed (px/s) a bot sprite keeps its facing. */
export const V2_BOT_FACING_MIN_SPEED = 60;
/** A bot sprite turns to the other axis only once that axis is this much faster. */
export const V2_BOT_FACING_AXIS_HYSTERESIS = 1.25;

/**
 * Facing of a bot sprite.
 *
 * A bot steers with a raw input that can switch direction every few frames,
 * e.g. while it keeps its distance to a teammate. Its movement stays smooth,
 * but a sprite that followed the input flickered between two rows. A bot
 * sprite therefore faces the way the bot actually moves, keeps its facing
 * while the bot stands, and changes between horizontal and vertical rows only
 * once one axis clearly dominates. Human players keep the direct input facing.
 */
export class V2BotCharacterFacing {
  private current: V2CharacterDirection | null = null;

  update(actor: Readonly<ActorState>): V2CharacterDirection {
    if (actor.lifeState !== "active") {
      this.current = null;
      return v2CharacterDirection(actor);
    }
    const { x, y } = actor.velocity;
    if (Math.hypot(x, y) < V2_BOT_FACING_MIN_SPEED) {
      this.current ??= v2CharacterDirection(actor);
      return this.current;
    }
    const horizontal = Math.abs(x) >= Math.abs(y);
    const currentHorizontal = this.current === "left" ||
      this.current === "right";
    const keepAxis = this.current !== null &&
      horizontal !== currentHorizontal &&
      Math.max(Math.abs(x), Math.abs(y)) <
        Math.min(Math.abs(x), Math.abs(y)) * V2_BOT_FACING_AXIS_HYSTERESIS;
    const useHorizontal = keepAxis ? currentHorizontal : horizontal;
    this.current = useHorizontal
      ? x >= 0 ? "right" : "left"
      : y >= 0 ? "down" : "up";
    return this.current;
  }
}

export function v2CharacterDirectionRow(
  direction: V2CharacterDirection,
): number {
  return V2_CHARACTER_DIRECTIONS.indexOf(direction);
}
