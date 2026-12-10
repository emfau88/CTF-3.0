import {
  createTeamDeathmatchWorldState,
  GameplayCoreRuntime,
  HELIX_CANOPY_V2,
  resolveBotDifficultyProfile,
  TdmBotController,
  TeamDeathmatchMode,
  type ActorState,
  type BotDifficultyId,
  type BotDifficultyProfile,
  type BotRulesVersion,
  type CoreActionIntent,
  type WorldMapData,
  type WorldPosition,
  type WorldRect,
  type WorldSnapshot,
  type WorldState,
} from "../src/core";
import { seededRandom } from "./map-quality-probe";

/**
 * Bot duel benchmark: the real runtime and the real TdmBotController in a
 * 1v1 duel against a scripted player proxy. It is a fast, reproducible
 * regression check for bot fairness changes. It is NOT a human playtest and
 * its absolute win rates do not describe how real players fare.
 */

export const BOT_DUEL_FRAME_MS = 16;
export const BOT_DUEL_MAX_FRAMES = 940;
export const BOT_DUEL_DEFAULT_DUELS_PER_CELL = 40;
export const BOT_DUEL_DIFFICULTIES: readonly BotDifficultyId[] = [
  "casual",
  "normal",
  "strong",
];

export type BotDuelProxyStyle = "good" | "average";
export type BotDuelLoadout = "pulse" | "shard" | "pulse+shard";

export interface BotDuelScenario {
  readonly id: string;
  readonly proxy: BotDuelProxyStyle;
  readonly loadout: BotDuelLoadout;
  readonly distance: number;
  /** false hides the proxy's projectiles from the bot, so it cannot evade them. */
  readonly botSeesProjectiles: boolean;
}

export const BOT_DUEL_SCENARIOS: readonly BotDuelScenario[] = [
  { id: "good-pulse-300", proxy: "good", loadout: "pulse", distance: 300, botSeesProjectiles: true },
  { id: "good-pulse-300-no-evasion", proxy: "good", loadout: "pulse", distance: 300, botSeesProjectiles: false },
  { id: "average-pulse-300", proxy: "average", loadout: "pulse", distance: 300, botSeesProjectiles: true },
  { id: "average-pulse-300-no-evasion", proxy: "average", loadout: "pulse", distance: 300, botSeesProjectiles: false },
  { id: "average-pulse-160", proxy: "average", loadout: "pulse", distance: 160, botSeesProjectiles: true },
  { id: "good-shard-300", proxy: "good", loadout: "shard", distance: 300, botSeesProjectiles: true },
  { id: "average-shard-300", proxy: "average", loadout: "shard", distance: 300, botSeesProjectiles: true },
  { id: "average-pulse-shard-300", proxy: "average", loadout: "pulse+shard", distance: 300, botSeesProjectiles: true },
  { id: "good-pulse-shard-300", proxy: "good", loadout: "pulse+shard", distance: 300, botSeesProjectiles: true },
];

export interface BotDuelOptions {
  readonly duelsPerCell?: number;
  readonly scenarios?: readonly BotDuelScenario[];
  readonly difficulties?: readonly BotDifficultyId[];
  readonly map?: WorldMapData;
  /** Bot rule set under test; defaults to the shipped `legacy` rules. */
  readonly botRules?: BotRulesVersion;
  readonly resolveProfile?: (difficulty: BotDifficultyId) => BotDifficultyProfile;
}

export interface BotDuelOutcome {
  readonly winner: "proxy" | "bot" | "draw" | "timeout";
  readonly durationMs: number;
  readonly damageToBot: number;
  readonly damageToProxy: number;
  /** Bot shots with another weapon than its previous shot less than 500 ms before. */
  readonly botQuickSwitches: number;
}

/** Two shots with different weapons closer than this count as interleaving. */
export const BOT_DUEL_QUICK_SWITCH_MS = 500;

export interface BotDuelCellResult {
  readonly scenarioId: string;
  readonly proxy: BotDuelProxyStyle;
  readonly loadout: BotDuelLoadout;
  readonly distance: number;
  readonly botSeesProjectiles: boolean;
  readonly difficulty: BotDifficultyId;
  readonly duels: number;
  readonly proxyWinPct: number;
  readonly botWinPct: number;
  readonly timeoutPct: number;
  readonly averageDuelSeconds: number;
  readonly proxyDps: number;
  readonly botDps: number;
  readonly botQuickSwitchesPerDuel: number;
}

export interface BotDuelReport {
  readonly mapId: string;
  readonly botRules: BotRulesVersion;
  readonly frameMs: number;
  readonly duelsPerCell: number;
  readonly lanes: Readonly<Record<string, { readonly a: WorldPosition; readonly b: WorldPosition }>>;
  readonly cells: readonly BotDuelCellResult[];
}

export function runBotDuelBenchmark(options: BotDuelOptions = {}): BotDuelReport {
  const map = options.map ?? HELIX_CANOPY_V2;
  const duelsPerCell = options.duelsPerCell ?? BOT_DUEL_DEFAULT_DUELS_PER_CELL;
  const scenarios = options.scenarios ?? BOT_DUEL_SCENARIOS;
  const difficulties = options.difficulties ?? BOT_DUEL_DIFFICULTIES;
  const botRules = options.botRules ?? "legacy";
  const resolveProfile = options.resolveProfile ??
    ((difficulty: BotDifficultyId) => resolveBotDifficultyProfile(difficulty, botRules));
  const lanes = new Map<number, DuelLane>();
  const cells: BotDuelCellResult[] = [];
  for (const scenario of scenarios) {
    if (!lanes.has(scenario.distance)) lanes.set(scenario.distance, findDuelLane(map, scenario.distance));
    const lane = lanes.get(scenario.distance)!;
    for (const difficulty of difficulties) {
      const profile = resolveProfile(difficulty);
      let proxyWins = 0;
      let botWins = 0;
      let timeouts = 0;
      let totalMs = 0;
      let damageToBot = 0;
      let damageToProxy = 0;
      let botQuickSwitches = 0;
      for (let index = 0; index < duelsPerCell; index++) {
        const outcome = runBotDuel(map, lane, scenario, profile, 1_000 + index * 7_919);
        if (outcome.winner === "proxy") proxyWins++;
        else if (outcome.winner === "bot") botWins++;
        else timeouts++;
        totalMs += outcome.durationMs;
        damageToBot += outcome.damageToBot;
        damageToProxy += outcome.damageToProxy;
        botQuickSwitches += outcome.botQuickSwitches;
      }
      const totalSeconds = totalMs / 1_000;
      cells.push({
        scenarioId: scenario.id,
        proxy: scenario.proxy,
        loadout: scenario.loadout,
        distance: scenario.distance,
        botSeesProjectiles: scenario.botSeesProjectiles,
        difficulty,
        duels: duelsPerCell,
        proxyWinPct: percent(proxyWins, duelsPerCell),
        botWinPct: percent(botWins, duelsPerCell),
        timeoutPct: percent(timeouts, duelsPerCell),
        averageDuelSeconds: Math.round(totalMs / duelsPerCell / 100) / 10,
        proxyDps: Math.round(damageToBot / totalSeconds),
        botDps: Math.round(damageToProxy / totalSeconds),
        botQuickSwitchesPerDuel: Math.round(botQuickSwitches / duelsPerCell * 10) / 10,
      });
    }
  }
  return {
    mapId: map.id,
    botRules,
    frameMs: BOT_DUEL_FRAME_MS,
    duelsPerCell,
    lanes: Object.fromEntries([...lanes.entries()].map(([distance, lane]) => [String(distance), lane])),
    cells,
  };
}

interface DuelLane {
  readonly a: WorldPosition;
  readonly b: WorldPosition;
}

/** First horizontal lane with line of sight and ±90 px lateral room at both ends. */
export function findDuelLane(map: WorldMapData, distance: number): DuelLane {
  const solids = map.geometry.solids;
  for (let y = 300; y < 820; y += 10) {
    for (let x = 450; x < 1_700; x += 10) {
      const a = { x, y };
      const b = { x: x + distance, y };
      let open = true;
      for (let dy = -90; dy <= 90 && open; dy += 30) {
        for (const point of [a, b]) {
          if (!isClear(point.x, point.y + dy, 24, solids)) open = false;
        }
      }
      if (open && !solids.some((solid) => segmentHitsRect(a, b, solid))) return { a, b };
    }
  }
  throw new Error(`No duel lane of ${distance} px on ${map.id}.`);
}

export function runBotDuel(
  map: WorldMapData,
  lane: DuelLane,
  scenario: BotDuelScenario,
  profile: BotDifficultyProfile,
  seed: number,
): BotDuelOutcome {
  const random = seededRandom(seed);
  let world: WorldState | null = null;
  const runtime = new GameplayCoreRuntime({
    mode: new TeamDeathmatchMode(),
    createWorld: () => (world = createTeamDeathmatchWorldState(map, { teamSize: 1 })),
    humanActorIds: ["blue-player"],
  });
  runtime.initialize();
  const state = world as unknown as WorldState;
  state.pickups = [];
  const proxyActor = findActor(state.actors, "blue-player");
  const botActor = findActor(state.actors, "red-player");
  for (const [actor, position] of [[proxyActor, lane.a], [botActor, lane.b]] as const) {
    actor.position = { ...position };
    actor.lastSafePosition = { ...position };
    actor.velocity = { x: 0, y: 0 };
    actor.spawnProtectionRemainingMs = 0;
    actor.health = 100;
    actor.armor = 0;
    if (scenario.loadout.includes("pulse")) actor.weapons.pulseAmmo = 54;
    if (scenario.loadout.includes("shard")) actor.weapons.shardAmmo = 54;
  }
  // A human holds one automatic weapon trigger at a time.
  const proxyWeapon = scenario.loadout === "shard" ? "shard" : "pulse";
  const controller = new TdmBotController(
    "red-player",
    undefined,
    undefined,
    undefined,
    undefined,
    1,
    ["blue-player"],
    profile,
    undefined,
    undefined,
    map,
  );
  // Draw order of the random values is part of the seeded baseline; keep it.
  let strafeSign = random() < .5 ? 1 : -1;
  let nextFlipMs = 400 + random() * 500;
  let wander = { x: 0, y: 0 };
  const good = scenario.proxy === "good";
  const reactionMs = good ? 250 + random() * 100 : 350 + random() * 200;
  const aimSigmaRadians = good ? .035 : .11;
  let snapshot: WorldSnapshot = runtime.snapshot;
  let damageToBot = 0;
  let damageToProxy = 0;
  let timeMs = 0;
  let botQuickSwitches = 0;
  let lastBotShot: { readonly weaponId: unknown; readonly timeMs: number } | null = null;
  for (let frame = 1; frame <= BOT_DUEL_MAX_FRAMES; frame++) {
    timeMs = frame * BOT_DUEL_FRAME_MS;
    const botView: WorldSnapshot = scenario.botSeesProjectiles
      ? snapshot
      : { ...snapshot, projectiles: snapshot.projectiles.filter((projectile) => projectile.teamId === "red") };
    const botActions = controller.readActions(botView, BOT_DUEL_FRAME_MS);
    for (const action of botActions) {
      if (action.action !== "fireWeapon") continue;
      const weaponId = (action.payload as { readonly weaponId?: unknown } | undefined)?.weaponId;
      if (
        lastBotShot &&
        lastBotShot.weaponId !== weaponId &&
        timeMs - lastBotShot.timeMs < BOT_DUEL_QUICK_SWITCH_MS
      ) {
        botQuickSwitches++;
      }
      lastBotShot = { weaponId, timeMs };
    }
    const proxyNow = findActor(snapshot.actors, "blue-player");
    const botNow = findActor(snapshot.actors, "red-player");
    const dx = botNow.position.x - proxyNow.position.x;
    const dy = botNow.position.y - proxyNow.position.y;
    const distance = Math.hypot(dx, dy) || 1;
    if (timeMs >= nextFlipMs) {
      strafeSign *= -1;
      nextFlipMs = timeMs + (good ? 450 + random() * 450 : 700 + random() * 900);
      const angle = random() * Math.PI * 2;
      wander = { x: Math.cos(angle), y: Math.sin(angle) };
    }
    let move: WorldPosition;
    if (good) {
      // Disciplined perpendicular strafing inside a 260–420 px band.
      const radial = distance > 420 ? .35 : distance < 260 ? -.35 : 0;
      move = {
        x: (-dy / distance) * strafeSign + (dx / distance) * radial,
        y: (dx / distance) * strafeSign + (dy / distance) * radial,
      };
    } else {
      // Average: wanders, drifts toward the enemy, stands still now and then.
      move = { x: wander.x * .7 + (dx / distance) * .3, y: wander.y * .7 + (dy / distance) * .3 };
      if ((timeMs / 1_000) % 3 < .6) move = { x: 0, y: 0 };
    }
    const moveLength = Math.hypot(move.x, move.y);
    const proxyActions: CoreActionIntent[] = moveLength > 0
      ? [{
        action: "move",
        phase: "held",
        actorId: "blue-player",
        direction: { x: move.x / moveLength, y: move.y / moveLength },
        magnitude: 1,
      }]
      : [];
    if (timeMs >= reactionMs) {
      const angle = Math.atan2(dy, dx) + gaussian(random) * aimSigmaRadians;
      const useWhip = distance <= 130 && proxyNow.weapons.whipCooldownMs <= 0;
      proxyActions.push({
        action: "fireWeapon",
        phase: "pressed",
        actorId: "blue-player",
        direction: { x: Math.cos(angle), y: Math.sin(angle) },
        payload: { weaponId: useWhip ? "whip" : proxyWeapon },
      });
    }
    const before = {
      proxy: proxyNow.health + proxyNow.armor,
      bot: botNow.health + botNow.armor,
    };
    const result = runtime.advance({
      sequence: frame,
      timeMs,
      deltaMs: BOT_DUEL_FRAME_MS,
      actions: [...proxyActions, ...botActions],
    });
    snapshot = result.snapshot;
    const proxyAfter = findActor(snapshot.actors, "blue-player");
    const botAfter = findActor(snapshot.actors, "red-player");
    damageToProxy += Math.max(0, before.proxy - (proxyAfter.health + proxyAfter.armor));
    damageToBot += Math.max(0, before.bot - (botAfter.health + botAfter.armor));
    const proxyDown = proxyAfter.lifeState !== "active";
    const botDown = botAfter.lifeState !== "active";
    if (proxyDown || botDown) {
      return {
        winner: proxyDown && botDown ? "draw" : proxyDown ? "bot" : "proxy",
        durationMs: timeMs,
        damageToBot,
        damageToProxy,
        botQuickSwitches,
      };
    }
  }
  return { winner: "timeout", durationMs: timeMs, damageToBot, damageToProxy, botQuickSwitches };
}

export function formatBotDuelMarkdown(
  report: BotDuelReport,
  meta: { readonly runId: string; readonly timestamp: string; readonly gitCommit: string; readonly gitDirty: boolean },
): string {
  const lines = [
    "# Bot-Duell-Benchmark",
    "",
    `- Lauf: ${meta.runId}`,
    `- Git: ${meta.gitCommit}${meta.gitDirty ? " (dirty)" : ""}`,
    `- Bot-Regeln: ${report.botRules}`,
    `- Map: ${report.mapId}; ${report.duelsPerCell} Duelle je Zeile und Stufe; ${report.frameMs} ms/Frame; max. ${BOT_DUEL_MAX_FRAMES * BOT_DUEL_FRAME_MS / 1_000} s je Duell`,
    "- Skript-Proxy gegen echten TdmBotController. **Kein menschlicher Spieltest**; die Werte zeigen Richtungen, keine absoluten Siegquoten echter Spieler.",
    "- Statistische Unschärfe bei 40 Duellen: etwa ±8 Prozentpunkte.",
    "",
    "## Bot-Siegquote",
    "",
    "| Szenario | Proxy | Waffen | Distanz | Bot sieht Projektile | Easy | Normal | Hard |",
    "| --- | --- | --- | ---: | --- | ---: | ---: | ---: |",
  ];
  const scenarioIds = [...new Set(report.cells.map((cell) => cell.scenarioId))];
  for (const scenarioId of scenarioIds) {
    const cells = report.cells.filter((cell) => cell.scenarioId === scenarioId);
    const first = cells[0];
    const byDifficulty = (difficulty: BotDifficultyId) => {
      const cell = cells.find((candidate) => candidate.difficulty === difficulty);
      return cell ? `${cell.botWinPct} %` : "–";
    };
    lines.push(`| ${scenarioId} | ${first.proxy} | ${first.loadout} | ${first.distance} | ${first.botSeesProjectiles ? "ja" : "nein"} | ${byDifficulty("casual")} | ${byDifficulty("normal")} | ${byDifficulty("strong")} |`);
  }
  lines.push(
    "",
    "## Details",
    "",
    "Schnelle Wechsel: Bot-Schüsse mit einer anderen Waffe als der vorige Schuss, weniger als 500 ms danach (Interleaving), Mittel je Duell.",
    "",
    "| Szenario | Stufe | Proxy-Sieg | Bot-Sieg | Zeitlimit | Ø Duell | Proxy-DPS | Bot-DPS | Schnelle Wechsel |",
    "| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
  );
  for (const cell of report.cells) {
    lines.push(`| ${cell.scenarioId} | ${cell.difficulty} | ${cell.proxyWinPct} % | ${cell.botWinPct} % | ${cell.timeoutPct} % | ${cell.averageDuelSeconds} s | ${cell.proxyDps} | ${cell.botDps} | ${cell.botQuickSwitchesPerDuel} |`);
  }
  return `${lines.join("\n")}\n`;
}

function findActor(actors: readonly ActorState[], id: string): ActorState {
  const actor = actors.find((candidate) => candidate.id === id);
  if (!actor) throw new Error(`Missing duel actor ${id}.`);
  return actor;
}

function isClear(x: number, y: number, clearance: number, solids: readonly WorldRect[]): boolean {
  return solids.every((solid) => {
    const nearestX = Math.min(Math.max(x, solid.x), solid.x + solid.width);
    const nearestY = Math.min(Math.max(y, solid.y), solid.y + solid.height);
    return (x - nearestX) ** 2 + (y - nearestY) ** 2 >= clearance * clearance;
  });
}

function segmentHitsRect(a: WorldPosition, b: WorldPosition, rect: WorldRect): boolean {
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

function gaussian(random: () => number): number {
  return Math.sqrt(-2 * Math.log(random() + 1e-9)) * Math.cos(2 * Math.PI * random());
}

function percent(count: number, total: number): number {
  return Math.round(count / total * 100);
}
