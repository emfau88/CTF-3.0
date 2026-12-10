import assert from "node:assert/strict";
import test from "node:test";
import { HELIX_CANOPY_V2 } from "../src/core";
import {
  BOT_DUEL_SCENARIOS,
  findDuelLane,
  formatBotDuelMarkdown,
  runBotDuelBenchmark,
} from "./bot-duel-benchmark";

test("bot duel benchmark finds open Helix lanes for every scenario distance", () => {
  for (const distance of new Set(BOT_DUEL_SCENARIOS.map((scenario) => scenario.distance))) {
    const lane = findDuelLane(HELIX_CANOPY_V2, distance);
    assert.equal(lane.b.x - lane.a.x, distance);
    assert.equal(lane.a.y, lane.b.y);
  }
});

test("bot duel benchmark is deterministic and reports complete cells", () => {
  const options = {
    duelsPerCell: 2,
    scenarios: BOT_DUEL_SCENARIOS.filter((scenario) =>
      scenario.id === "average-pulse-shard-300" ||
      scenario.id === "average-pulse-300-no-evasion"
    ),
    difficulties: ["normal"] as const,
  };
  const first = runBotDuelBenchmark(options);
  const second = runBotDuelBenchmark(options);
  assert.deepEqual(second, first);
  assert.equal(first.cells.length, 2);
  for (const cell of first.cells) {
    assert.equal(cell.proxyWinPct + cell.botWinPct + cell.timeoutPct <= 101, true);
    assert.equal(cell.averageDuelSeconds > 0, true);
  }
  const markdown = formatBotDuelMarkdown(first, {
    runId: "test",
    timestamp: "test",
    gitCommit: "test",
    gitDirty: false,
  });
  assert.match(markdown, /Kein menschlicher Spieltest/);
  assert.match(markdown, /average-pulse-shard-300/);
});
