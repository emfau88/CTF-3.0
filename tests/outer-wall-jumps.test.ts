import assert from "node:assert/strict";
import test from "node:test";
import {
  createTeamDeathmatchWorldState,
  GameplayCoreRuntime,
  HELIX_CANOPY_V2,
  isOuterWallSolid,
  TeamDeathmatchMode,
  WORLD_MAPS,
  type CoreActionIntent,
  type WorldGeometry,
  type WorldMapData,
  type WorldPosition,
  type WorldRect,
} from "../src/core";

const FRAME_MS = 1000 / 60;
const ACTOR_RADIUS = 16;
const RUN_UP_PX = 40;
const FACE_SAMPLE_SPACING_PX = 160;

interface HeldJumpResult {
  readonly position: WorldPosition;
  readonly jumped: boolean;
}

/**
 * Runs the blue player from `start` along `direction`, presses and holds jump
 * as the player reaches a solid (as a held Space key does), and returns where
 * the player stands once the jump has landed.
 */
function runHeldJump(
  map: WorldMapData,
  geometry: WorldGeometry,
  start: WorldPosition,
  direction: WorldPosition,
): HeldJumpResult {
  const runtime = new GameplayCoreRuntime({
    mode: new TeamDeathmatchMode(),
    humanActorIds: ["blue-player"],
    createWorld: () => {
      const world = createTeamDeathmatchWorldState(map, {
        teamSizes: { blue: 1, red: 1 },
      });
      world.geometry = geometry;
      world.pickups = [];
      const player = world.actors.find((actor) => actor.id === "blue-player");
      assert.ok(player);
      player.position = { ...start };
      return world;
    },
  });
  let frame = runtime.initialize();
  let sequence = 0;
  let timeMs = 0;
  let jumpStartedAtMs: number | null = null;
  const player = () => {
    const actor = frame.snapshot.actors.find((entry) => entry.id === "blue-player");
    assert.ok(actor);
    return actor;
  };
  for (let index = 0; index < 150; index += 1) {
    const actions: CoreActionIntent[] = index < 110
      ? [{ action: "move", phase: "held", actorId: "blue-player", direction, magnitude: 1 }]
      : [];
    const { x, y } = player().position;
    if (
      jumpStartedAtMs === null &&
      blockedAt(geometry, x + direction.x * 2, y + direction.y * 2)
    ) {
      jumpStartedAtMs = timeMs;
      actions.push(
        { action: "jump", phase: "pressed", actorId: "blue-player" },
        { action: "jump", phase: "held", actorId: "blue-player" },
      );
    } else if (jumpStartedAtMs !== null && timeMs - jumpStartedAtMs < 1_000) {
      actions.push({ action: "jump", phase: "held", actorId: "blue-player" });
    }
    sequence += 1;
    timeMs += FRAME_MS;
    frame = runtime.advance({ sequence, timeMs, deltaMs: FRAME_MS, actions });
  }
  return { position: { ...player().position }, jumped: jumpStartedAtMs !== null };
}

function blockedAt(geometry: WorldGeometry, x: number, y: number): boolean {
  return geometry.solids.some((solid) => circleOverlaps(solid, x, y));
}

function circleOverlaps(rect: WorldRect, x: number, y: number): boolean {
  const dx = Math.max(rect.x - x, 0, x - (rect.x + rect.width));
  const dy = Math.max(rect.y - y, 0, y - (rect.y + rect.height));
  // A resting actor sits a tiny separation away from the surface.
  return dx * dx + dy * dy < ACTOR_RADIUS * ACTOR_RADIUS - 1;
}

/** Floor where a grounded player can stand: inside the map, off every solid and gap. */
function standable(geometry: WorldGeometry, position: WorldPosition): boolean {
  const { bounds } = geometry;
  return (
    position.x >= bounds.minX + ACTOR_RADIUS - 0.5 &&
    position.x <= bounds.maxX - ACTOR_RADIUS + 0.5 &&
    position.y >= bounds.minY + ACTOR_RADIUS - 0.5 &&
    position.y <= bounds.maxY - ACTOR_RADIUS + 0.5 &&
    !blockedAt(geometry, position.x, position.y) &&
    !geometry.gaps.some((gap) =>
      position.x > gap.x && position.x < gap.x + gap.width &&
      position.y > gap.y && position.y < gap.y + gap.height
    )
  );
}

/** Run-ups onto every open face of each outer-wall solid, a few per face. */
function outerWallApproaches(geometry: WorldGeometry) {
  const approaches: { solid: WorldRect; start: WorldPosition; direction: WorldPosition }[] = [];
  const offset = ACTOR_RADIUS + RUN_UP_PX;
  for (const solid of geometry.solids) {
    if (!isOuterWallSolid(solid, geometry.bounds, ACTOR_RADIUS)) continue;
    const faces = [
      { direction: { x: 0, y: 1 }, along: "x", fixed: solid.y - offset },
      { direction: { x: 0, y: -1 }, along: "x", fixed: solid.y + solid.height + offset },
      { direction: { x: 1, y: 0 }, along: "y", fixed: solid.x - offset },
      { direction: { x: -1, y: 0 }, along: "y", fixed: solid.x + solid.width + offset },
    ] as const;
    for (const face of faces) {
      const from = face.along === "x" ? solid.x : solid.y;
      const length = face.along === "x" ? solid.width : solid.height;
      const count = Math.max(1, Math.floor(length / FACE_SAMPLE_SPACING_PX));
      for (let index = 0; index < count; index += 1) {
        const along = from + (length * (index + 0.5)) / count;
        const start = face.along === "x"
          ? { x: along, y: face.fixed }
          : { x: face.fixed, y: along };
        // The whole run-up has to be open floor, or the player would not reach this face.
        let open = true;
        for (let step = 0; step <= RUN_UP_PX; step += 4) {
          if (!standable(geometry, {
            x: start.x + face.direction.x * step,
            y: start.y + face.direction.y * step,
          })) {
            open = false;
            break;
          }
        }
        if (open) approaches.push({ solid, start, direction: face.direction });
      }
    }
  }
  return approaches;
}

test("a held jump clears an inner wall but never a wall at the map edge", () => {
  const base = HELIX_CANOPY_V2.geometry;
  const inner: WorldRect = { id: "inner", x: 1_000, y: 400, width: 60, height: 300 };
  const outer: WorldRect = { id: "outer", x: 1_000, y: base.bounds.minY, width: 300, height: 60 };
  assert.equal(isOuterWallSolid(inner, base.bounds, ACTOR_RADIUS), false);
  assert.equal(isOuterWallSolid(outer, base.bounds, ACTOR_RADIUS), true);

  const innerOnly: WorldGeometry = { bounds: base.bounds, solids: [inner], gaps: [] };
  const crossed = runHeldJump(HELIX_CANOPY_V2, innerOnly, { x: 900, y: 550 }, { x: 1, y: 0 });
  assert.equal(crossed.jumped, true);
  assert.ok(crossed.position.x > inner.x + inner.width, `landed at x ${crossed.position.x}`);

  const outerOnly: WorldGeometry = { bounds: base.bounds, solids: [outer], gaps: [] };
  const held = runHeldJump(HELIX_CANOPY_V2, outerOnly, { x: 1_150, y: 160 }, { x: 0, y: -1 });
  assert.equal(held.jumped, true);
  assert.ok(standable(outerOnly, held.position), `ended at ${held.position.x},${held.position.y}`);
  assert.ok(held.position.y >= outer.y + outer.height + ACTOR_RADIUS - 1);
});

test("no held jump into the outer wall of any map leaves the player inside or behind it", () => {
  for (const map of WORLD_MAPS) {
    const approaches = outerWallApproaches(map.geometry);
    const hasOuterWall = map.geometry.solids.some((solid) =>
      isOuterWallSolid(solid, map.geometry.bounds, ACTOR_RADIUS)
    );
    // Maps without wall solids end at the map boundary, which already holds.
    assert.equal(approaches.length > 0, hasOuterWall, `${map.id}: no run-up onto its outer wall`);
    for (const { solid, start, direction } of approaches) {
      const result = runHeldJump(map, map.geometry, start, direction);
      assert.equal(result.jumped, true, `${map.id} ${solid.id}: player never reached the wall`);
      assert.ok(
        standable(map.geometry, result.position),
        `${map.id} ${solid.id}: jump from ${Math.round(start.x)},${Math.round(start.y)} ` +
          `ended at ${Math.round(result.position.x)},${Math.round(result.position.y)}`,
      );
    }
  }
});
