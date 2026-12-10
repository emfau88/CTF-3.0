import {
  createActorState,
  createEmptyWorldState,
  WORLD_MAP_ACTOR_RADIUS,
  WORLD_MAPS,
  type WorldMapData,
  type WorldPosition,
  type WorldRect,
} from "../src/core";
import { moveDiagnosticControlledActor } from "../src/core/runtime/updateDiagnosticControlledActor";

/**
 * Map quality probe: measurable map gates for walkability, false openings,
 * wall sliding and openness. It reads real map data and runs the real
 * movement step; it does not replace the human readability checks.
 */

const GRID_STEP_PX = 4;
const GAP_DANGER_INSET_RATIO = .2;
/** Deepest solid a held jump with run-up crosses (measured with the real movement step). */
export const MAP_PROBE_HELD_JUMP_MAX_DEPTH_PX = 212;
const RUN_SPEED_PX_PER_S = 228;

export const MAP_PROBE_DEFAULT_SLIDE_RUNS = 1_600;
export const MAP_PROBE_SIGHTLINE_BANDS = [
  [150, 400],
  [400, 700],
  [700, 1_100],
] as const;

export interface MapProbePassage {
  readonly a: string;
  readonly b: string;
  readonly freeWidth: number;
}

export interface MapProbeSnagSample {
  readonly x: number;
  readonly y: number;
  readonly solidId: string;
  readonly direction: readonly [number, number];
}

export interface MapProbeSightlineBand {
  readonly minDistance: number;
  readonly maxDistance: number;
  readonly pairs: number;
  readonly lineOfSightShare: number;
}

export interface MapProbeResult {
  readonly mapId: string;
  readonly bounds: { readonly width: number; readonly height: number };
  readonly solids: number;
  readonly gaps: number;
  readonly jumpLinks: number;
  readonly walkableAreaPx2: number;
  readonly walkableAreaShare: number;
  readonly isolatedPocketAreas: readonly number[];
  readonly jumpOnlyPocketCount: number;
  readonly jumpableSolids: number;
  readonly falseOpenings: readonly MapProbePassage[];
  readonly tightPassages: readonly MapProbePassage[];
  readonly unreachable: readonly string[];
  readonly spawnCentroidDistance: number | null;
  readonly slide: {
    readonly runs: number;
    readonly wallContactRuns: number;
    readonly snagRuns: number;
    readonly snagShareOfContacts: number;
    readonly hotSolids: readonly (readonly [string, number])[];
    readonly samples: readonly MapProbeSnagSample[];
  };
  readonly sightlines: readonly MapProbeSightlineBand[];
}

export interface MapProbeOptions {
  readonly maps?: readonly WorldMapData[];
  readonly slideRuns?: number;
  readonly sightlinePoints?: number;
}

export interface MapProbeReport {
  readonly slideRuns: number;
  readonly sightlinePoints: number;
  readonly maps: readonly MapProbeResult[];
}

export function runMapQualityProbe(options: MapProbeOptions = {}): MapProbeReport {
  const slideRuns = options.slideRuns ?? MAP_PROBE_DEFAULT_SLIDE_RUNS;
  const sightlinePoints = options.sightlinePoints ?? 900;
  return {
    slideRuns,
    sightlinePoints,
    maps: (options.maps ?? WORLD_MAPS).map((map) =>
      probeMap(map, slideRuns, sightlinePoints)
    ),
  };
}

export function probeMap(
  map: WorldMapData,
  slideRuns = MAP_PROBE_DEFAULT_SLIDE_RUNS,
  sightlinePoints = 900,
): MapProbeResult {
  const reachability = analyzeReachability(map);
  return {
    ...reachability,
    slide: probeWallSlide(map, slideRuns),
    sightlines: measureSightlines(map, sightlinePoints),
  };
}

function analyzeReachability(
  map: WorldMapData,
): Omit<MapProbeResult, "slide" | "sightlines"> {
  const radius = WORLD_MAP_ACTOR_RADIUS;
  const bounds = map.geometry.bounds;
  const solids = map.geometry.solids;
  const fallZones = map.geometry.gaps.map(insetGap);
  const width = Math.floor((bounds.maxX - bounds.minX) / GRID_STEP_PX);
  const height = Math.floor((bounds.maxY - bounds.minY) / GRID_STEP_PX);
  const walkable = new Uint8Array(width * height);
  for (let j = 0; j < height; j++) {
    for (let i = 0; i < width; i++) {
      const x = bounds.minX + i * GRID_STEP_PX + GRID_STEP_PX / 2;
      const y = bounds.minY + j * GRID_STEP_PX + GRID_STEP_PX / 2;
      if (
        x < bounds.minX + radius || x > bounds.maxX - radius ||
        y < bounds.minY + radius || y > bounds.maxY - radius
      ) continue;
      if (solids.some((solid) => circleOverlapsRect({ x, y }, radius, solid))) continue;
      if (fallZones.some((zone) => pointInRect({ x, y }, zone))) continue;
      walkable[j * width + i] = 1;
    }
  }

  const component = new Int32Array(width * height).fill(-1);
  const sizes: number[] = [];
  for (let start = 0; start < walkable.length; start++) {
    if (!walkable[start] || component[start] >= 0) continue;
    const id = sizes.length;
    let size = 0;
    const stack = [start];
    component[start] = id;
    while (stack.length > 0) {
      const cell = stack.pop()!;
      size++;
      const i = cell % width;
      const j = (cell - i) / width;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const ni = i + di;
        const nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= width || nj >= height) continue;
        const next = nj * width + ni;
        if (walkable[next] && component[next] < 0) {
          component[next] = id;
          stack.push(next);
        }
      }
    }
    sizes.push(size);
  }
  const componentAt = (position: WorldPosition): number => {
    const i = Math.floor((position.x - bounds.minX) / GRID_STEP_PX);
    const j = Math.floor((position.y - bounds.minY) / GRID_STEP_PX);
    if (i < 0 || j < 0 || i >= width || j >= height) return -2;
    return walkable[j * width + i] ? component[j * width + i] : -1;
  };

  const spawnVotes = new Map<number, number>();
  for (const spawn of map.spawnPoints) {
    const id = componentAt(spawn.position);
    spawnVotes.set(id, (spawnVotes.get(id) ?? 0) + 1);
  }
  const main = [...spawnVotes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
  const cellArea = GRID_STEP_PX * GRID_STEP_PX;
  const walkableAreaPx2 = (sizes[main] ?? 0) * cellArea;
  const isolatedPocketAreas = sizes
    .map((size, id) => ({ id, area: size * cellArea }))
    .filter((pocket) => pocket.id !== main && pocket.area >= 400)
    .map((pocket) => pocket.area)
    .sort((a, b) => b - a);

  const jumpOnlyPockets = new Set<number>();
  const jumpableSolids = new Set<string>();
  for (const solid of solids) {
    for (let t = .1; t <= .9; t += .2) {
      const y = solid.y + solid.height * t;
      const x = solid.x + solid.width * t;
      const probes: readonly [WorldPosition, WorldPosition, number][] = [
        [{ x: solid.x - radius - 2, y }, { x: solid.x + solid.width + radius + 2, y }, solid.width],
        [{ x, y: solid.y - radius - 2 }, { x, y: solid.y + solid.height + radius + 2 }, solid.height],
      ];
      for (const [a, b, depth] of probes) {
        if (depth > MAP_PROBE_HELD_JUMP_MAX_DEPTH_PX) continue;
        const ca = componentAt(a);
        const cb = componentAt(b);
        for (const [from, to] of [[ca, cb], [cb, ca]] as const) {
          if (from !== main || to < 0) continue;
          if (to !== main) jumpOnlyPockets.add(to);
          else jumpableSolids.add(solid.id);
        }
      }
    }
  }

  const bordersMain = (a: WorldRect, b: WorldRect): boolean => {
    const midpoint = {
      x: (Math.max(a.x, b.x) + Math.min(a.x + a.width, b.x + b.width)) / 2,
      y: (Math.max(a.y, b.y) + Math.min(a.y + a.height, b.y + b.height)) / 2,
    };
    return [[0, -40], [0, 40], [-40, 0], [40, 0]].some(([ox, oy]) =>
      componentAt({ x: midpoint.x + ox, y: midpoint.y + oy }) === main
    );
  };
  const falseOpenings: MapProbePassage[] = [];
  const tightPassages: MapProbePassage[] = [];
  for (let a = 0; a < solids.length; a++) {
    for (let b = a + 1; b < solids.length; b++) {
      const distance = rectDistance(solids[a], solids[b]);
      if (distance === 0) continue;
      const passage = {
        a: solids[a].id,
        b: solids[b].id,
        freeWidth: Math.round(distance * 10) / 10,
      };
      if (!bordersMain(solids[a], solids[b])) continue;
      if (distance < 2 * radius) {
        if (distance >= 4) falseOpenings.push(passage);
      } else if (distance < 3 * radius) {
        tightPassages.push(passage);
      }
    }
  }

  const unreachable: string[] = [];
  for (const pickup of map.pickupSpawns) {
    if (componentAt(pickup.position) !== main) unreachable.push(`pickup:${pickup.id}`);
  }
  for (const spawn of map.spawnPoints) {
    if (componentAt(spawn.position) !== main) unreachable.push(`spawn:${spawn.id}`);
  }
  for (const [key, base] of [
    ["blueBase", map.gameplay.blueBase],
    ["redBase", map.gameplay.redBase],
  ] as const) {
    const center = { x: base.x + base.width / 2, y: base.y + base.height / 2 };
    if (componentAt(center) !== main) unreachable.push(key);
  }

  const blue = map.spawnPoints.filter((spawn) => spawn.teamId === "blue");
  const red = map.spawnPoints.filter((spawn) => spawn.teamId === "red");
  const spawnCentroidDistance = blue.length > 0 && red.length > 0
    ? Math.round(distanceBetween(centroid(blue.map((s) => s.position)), centroid(red.map((s) => s.position))))
    : null;
  const worldArea = (bounds.maxX - bounds.minX) * (bounds.maxY - bounds.minY);
  return {
    mapId: map.id,
    bounds: { width: bounds.maxX - bounds.minX, height: bounds.maxY - bounds.minY },
    solids: solids.length,
    gaps: map.geometry.gaps.length,
    jumpLinks: map.navigation.jumpLinks.length,
    walkableAreaPx2,
    walkableAreaShare: Math.round(walkableAreaPx2 / worldArea * 1000) / 10,
    isolatedPocketAreas,
    jumpOnlyPocketCount: jumpOnlyPockets.size,
    jumpableSolids: jumpableSolids.size,
    falseOpenings,
    tightPassages,
    unreachable,
    spawnCentroidDistance,
  };
}

/**
 * Wall-slide probe. A snag means the actor touches a solid, the input is not
 * head-on into that surface (|cos| < .8), and it still moves below 35 % of run
 * speed for at least 150 ms. Every run starts at a seeded random free point.
 */
function probeWallSlide(map: WorldMapData, runs: number): MapProbeResult["slide"] {
  const radius = WORLD_MAP_ACTOR_RADIUS;
  const geometry = map.geometry;
  const bounds = geometry.bounds;
  const random = seededRandom(42);
  const directions = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]
    .map(([x, y]) => ({ x: x / Math.hypot(x, y), y: y / Math.hypot(x, y) }));
  let completed = 0;
  let tries = 0;
  let wallContactRuns = 0;
  let snagRuns = 0;
  const hot = new Map<string, number>();
  const samples: MapProbeSnagSample[] = [];
  while (completed < runs && tries < runs * 25) {
    tries++;
    const start = {
      x: bounds.minX + radius + random() * (bounds.maxX - bounds.minX - 2 * radius),
      y: bounds.minY + radius + random() * (bounds.maxY - bounds.minY - 2 * radius),
    };
    if (geometry.solids.some((solid) => circleOverlapsRect(start, radius + 2, solid))) continue;
    if (geometry.gaps.some((gap) =>
      start.x > gap.x - radius && start.x < gap.x + gap.width + radius &&
      start.y > gap.y - radius && start.y < gap.y + gap.height + radius
    )) continue;
    const direction = directions[completed % directions.length];
    const world = createEmptyWorldState();
    world.geometry = { ...geometry, gaps: [] };
    const actor = createActorState({ id: "probe", kind: "player", position: start, radius });
    let touched = false;
    let slowContactMs = 0;
    let snag: MapProbeSnagSample | null = null;
    for (let frame = 0; frame < 75; frame++) {
      moveDiagnosticControlledActor(world, actor, {
        sequence: frame,
        timeMs: world.timeMs,
        deltaMs: 16,
        actions: [{ action: "move", phase: "held", direction, magnitude: 1 }],
      });
      world.timeMs += 16;
      const push = nearestSolidContact(actor.position, radius, geometry.solids);
      const speed = Math.hypot(actor.velocity.x, actor.velocity.y);
      const nearBounds =
        actor.position.x < bounds.minX + radius + 1 || actor.position.x > bounds.maxX - radius - 1 ||
        actor.position.y < bounds.minY + radius + 1 || actor.position.y > bounds.maxY - radius - 1;
      if (push) touched = true;
      if (
        frame > 12 && push && !nearBounds &&
        Math.abs(direction.x * push.normal.x + direction.y * push.normal.y) < .8 &&
        speed < RUN_SPEED_PX_PER_S * .35
      ) {
        slowContactMs += 16;
        if (slowContactMs >= 150 && !snag) {
          snag = {
            x: Math.round(actor.position.x),
            y: Math.round(actor.position.y),
            solidId: push.solidId,
            direction: [Math.round(direction.x * 100) / 100, Math.round(direction.y * 100) / 100],
          };
        }
      } else {
        slowContactMs = 0;
      }
    }
    completed++;
    if (touched) wallContactRuns++;
    if (snag) {
      snagRuns++;
      hot.set(snag.solidId, (hot.get(snag.solidId) ?? 0) + 1);
      if (samples.length < 400) samples.push(snag);
    }
  }
  return {
    runs: completed,
    wallContactRuns,
    snagRuns,
    snagShareOfContacts: Math.round(snagRuns / Math.max(1, wallContactRuns) * 1000) / 10,
    hotSolids: [...hot.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6),
    samples,
  };
}

/** Share of random walkable point pairs with an unobstructed line (solids block, gaps do not). */
function measureSightlines(map: WorldMapData, pointCount: number): readonly MapProbeSightlineBand[] {
  const radius = WORLD_MAP_ACTOR_RADIUS;
  const geometry = map.geometry;
  const bounds = geometry.bounds;
  const random = seededRandom(7);
  const points: WorldPosition[] = [];
  let tries = 0;
  while (points.length < pointCount && tries < pointCount * 50) {
    tries++;
    const point = {
      x: bounds.minX + radius + random() * (bounds.maxX - bounds.minX - 2 * radius),
      y: bounds.minY + radius + random() * (bounds.maxY - bounds.minY - 2 * radius),
    };
    if (geometry.solids.some((solid) => circleOverlapsRect(point, radius, solid))) continue;
    if (geometry.gaps.some((gap) =>
      point.x > gap.x && point.x < gap.x + gap.width &&
      point.y > gap.y && point.y < gap.y + gap.height
    )) continue;
    points.push(point);
  }
  const counts = MAP_PROBE_SIGHTLINE_BANDS.map(() => ({ pairs: 0, clear: 0 }));
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j += 3) {
      const distance = distanceBetween(points[i], points[j]);
      const band = MAP_PROBE_SIGHTLINE_BANDS.findIndex(([min, max]) =>
        distance >= min && distance < max
      );
      if (band < 0) continue;
      counts[band].pairs++;
      if (!geometry.solids.some((solid) => segmentIntersectsRect(points[i], points[j], solid))) {
        counts[band].clear++;
      }
    }
  }
  return MAP_PROBE_SIGHTLINE_BANDS.map(([minDistance, maxDistance], index) => ({
    minDistance,
    maxDistance,
    pairs: counts[index].pairs,
    lineOfSightShare: counts[index].pairs > 0
      ? Math.round(counts[index].clear / counts[index].pairs * 1000) / 10
      : 0,
  }));
}

export function formatMapQualityProbeMarkdown(
  report: MapProbeReport,
  meta: { readonly runId: string; readonly timestamp: string; readonly gitCommit: string; readonly gitDirty: boolean },
): string {
  const lines = [
    "# Map-Qualitätssonde",
    "",
    `- Lauf: ${meta.runId}`,
    `- Git: ${meta.gitCommit}${meta.gitDirty ? " (dirty)" : ""}`,
    `- Wall-Slide-Läufe je Map: ${report.slideRuns}; Sichtlinien-Punkte je Map: ${report.sightlinePoints}`,
    "- Simulation mit echter Bewegungsfunktion; ersetzt keine menschliche Lesbarkeitsprüfung.",
    "",
    "| Map | Welt | begehbar | Solids | isolierte Taschen | Scheinspalte 4–32 px | Engstellen 32–48 px | Hängen (Anteil Wandkontakte) | Sichtlinie 150–400 / 400–700 / 700–1100 | überspringbare Solids | unerreichbar |",
    "| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: |",
  ];
  for (const map of report.maps) {
    lines.push(`| ${map.mapId} | ${map.bounds.width}×${map.bounds.height} | ${(map.walkableAreaPx2 / 1_000_000).toFixed(2)} Mio. px² (${map.walkableAreaShare} %) | ${map.solids} | ${map.isolatedPocketAreas.length} | ${map.falseOpenings.length} | ${map.tightPassages.length} | ${map.slide.snagShareOfContacts} % (${map.slide.snagRuns}/${map.slide.wallContactRuns}) | ${map.sightlines.map((band) => `${band.lineOfSightShare} %`).join(" / ")} | ${map.jumpableSolids} | ${map.unreachable.length} |`);
  }
  lines.push("", "## Hotspots und Einzelbefunde", "");
  for (const map of report.maps) {
    const details = [
      map.slide.hotSolids.length > 0
        ? `Hängen an: ${map.slide.hotSolids.map(([id, count]) => `${id} (${count})`).join(", ")}`
        : null,
      map.falseOpenings.length > 0
        ? `Scheinspalte: ${map.falseOpenings.map((p) => `${p.a}/${p.b} ${p.freeWidth} px`).join(", ")}`
        : null,
      map.tightPassages.length > 0
        ? `Engstellen: ${map.tightPassages.map((p) => `${p.a}/${p.b} ${p.freeWidth} px`).join(", ")}`
        : null,
      map.unreachable.length > 0 ? `Unerreichbar: ${map.unreachable.join(", ")}` : null,
    ].filter((line): line is string => line !== null);
    if (details.length === 0) continue;
    lines.push(`- **${map.mapId}**`);
    for (const detail of details) lines.push(`  - ${detail}`);
  }
  return `${lines.join("\n")}\n`;
}

function insetGap(gap: WorldRect): WorldRect {
  return {
    ...gap,
    x: gap.x + gap.width * GAP_DANGER_INSET_RATIO,
    y: gap.y + gap.height * GAP_DANGER_INSET_RATIO,
    width: gap.width * (1 - 2 * GAP_DANGER_INSET_RATIO),
    height: gap.height * (1 - 2 * GAP_DANGER_INSET_RATIO),
  };
}

function nearestSolidContact(
  position: WorldPosition,
  radius: number,
  solids: readonly WorldRect[],
): { readonly normal: WorldPosition; readonly solidId: string } | null {
  let best: { distance: number; normal: WorldPosition; solidId: string } | null = null;
  for (const solid of solids) {
    const nearestX = clamp(position.x, solid.x, solid.x + solid.width);
    const nearestY = clamp(position.y, solid.y, solid.y + solid.height);
    const dx = position.x - nearestX;
    const dy = position.y - nearestY;
    const distance = Math.hypot(dx, dy);
    if (distance <= radius + .6 && (!best || distance < best.distance)) {
      best = {
        distance,
        normal: distance > 0 ? { x: dx / distance, y: dy / distance } : { x: 0, y: 0 },
        solidId: solid.id,
      };
    }
  }
  return best ? { normal: best.normal, solidId: best.solidId } : null;
}

function circleOverlapsRect(center: WorldPosition, radius: number, rect: WorldRect): boolean {
  const nearestX = clamp(center.x, rect.x, rect.x + rect.width);
  const nearestY = clamp(center.y, rect.y, rect.y + rect.height);
  return (center.x - nearestX) ** 2 + (center.y - nearestY) ** 2 < radius * radius;
}

function pointInRect(point: WorldPosition, rect: WorldRect): boolean {
  return point.x >= rect.x && point.x <= rect.x + rect.width &&
    point.y >= rect.y && point.y <= rect.y + rect.height;
}

function rectDistance(a: WorldRect, b: WorldRect): number {
  const dx = Math.max(0, a.x - (b.x + b.width), b.x - (a.x + a.width));
  const dy = Math.max(0, a.y - (b.y + b.height), b.y - (a.y + a.height));
  return Math.hypot(dx, dy);
}

function segmentIntersectsRect(a: WorldPosition, b: WorldPosition, rect: WorldRect): boolean {
  let t0 = 0;
  let t1 = 1;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  for (const [p, q] of [
    [-dx, a.x - rect.x],
    [dx, rect.x + rect.width - a.x],
    [-dy, a.y - rect.y],
    [dy, rect.y + rect.height - a.y],
  ] as const) {
    if (p === 0) {
      if (q < 0) return false;
      continue;
    }
    const t = q / p;
    if (p < 0) {
      if (t > t1) return false;
      if (t > t0) t0 = t;
    } else {
      if (t < t0) return false;
      if (t < t1) t1 = t;
    }
  }
  return true;
}

function centroid(points: readonly WorldPosition[]): WorldPosition {
  return {
    x: points.reduce((sum, point) => sum + point.x, 0) / points.length,
    y: points.reduce((sum, point) => sum + point.y, 0) / points.length,
  };
}

function distanceBetween(a: WorldPosition, b: WorldPosition): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/** Deterministic LCG so probe results are reproducible between runs. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1_664_525 + 1_013_904_223) >>> 0;
    return state / 2 ** 32;
  };
}
