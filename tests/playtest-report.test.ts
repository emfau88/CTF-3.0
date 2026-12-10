import assert from "node:assert/strict";
import test from "node:test";
import type { PlaytestTelemetrySummary } from "../src/core";
import {
  createPlaytestReport,
  PLAYTEST_ARCHIVE_LIMIT,
  PLAYTEST_ARCHIVE_STORAGE_KEY,
  playtestReportFileName,
  readPlaytestArchive,
  storePlaytestReport,
  withPlaytestAnswers,
  type PlaytestMatchInfo,
  type PlaytestReport,
} from "../src/playtestReport";
import {
  checkM1Gate,
  collectPlaytestReports,
  formatPlaytestSummaryMarkdown,
  groupPlaytestReports,
} from "../scripts/playtestSummary";

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  };
}

const MATCH: PlaytestMatchInfo = {
  mapId: "helix-canopy-v2",
  mode: "tdm",
  blueTeamSize: 2,
  redTeamSize: 2,
  blueBotDifficulty: "normal",
  redBotDifficulty: "normal",
  botRules: "v2",
  blind: { runId: "blind-1", label: "B", matchNumber: 2, total: 6 },
  context: "quick-play",
  outcome: "loss",
  blueScore: 7,
  redScore: 10,
};

function telemetry(instantDeathShare: number, deathsPerMinute = 3): PlaytestTelemetrySummary {
  return {
    schemaVersion: 1,
    playedMs: 120_000,
    humans: [{
      actorId: "blue-player",
      kills: 4,
      deaths: 6,
      falls: 0,
      killDeathRatio: 0.667,
      deathsPerMinute,
      meanLifetimeMs: 15_000,
      medianLifetimeMs: 14_000,
      meanTimeToKillMs: 1_400,
      instantDeathShare,
      meanAttackersBeforeDeath: 1.5,
      damageTakenByWeapon: { pulse: 300 },
      offscreenDamageShare: 0.1,
      weapons: { pulse: { shots: 40, hits: 20 } },
      hitRate: 0.5,
    }],
    botWeapons: { pulse: { shots: 60, hits: 30 } },
    botHitRate: 0.5,
  };
}

function report(
  minute: number,
  match: Partial<PlaytestMatchInfo>,
  ratings: PlaytestReport["ratings"],
  instantDeathShare: number,
): PlaytestReport {
  return withPlaytestAnswers(createPlaytestReport({
    match: { ...MATCH, ...match },
    telemetry: telemetry(instantDeathShare),
    now: new Date(Date.UTC(2026, 11, 12, 18, minute)),
  }), ratings, "");
}

test("playtest reports keep only valid answers and name the blind variant", () => {
  const created = createPlaytestReport({
    match: MATCH,
    telemetry: telemetry(0.2),
    now: new Date("2026-12-12T18:00:00.000Z"),
  });
  assert.equal(created.kind, "core-arena-playtest");
  assert.equal(created.id, "2026-12-12T18-00-00-000Z-helix-canopy-v2-tdm");
  assert.equal(
    playtestReportFileName(created),
    "core-arena-playtest-2026-12-12T18-00-00-000Z-helix-canopy-v2-tdm-variante-B.json",
  );
  const answered = withPlaytestAnswers(
    created,
    { difficulty: 5, fairness: 9, hectic: 2.5, replay: 7 },
    "  Rail kam aus dem Nichts.  ",
  );
  assert.deepEqual(answered.ratings, { difficulty: 5, replay: 7 });
  assert.equal(answered.comment, "Rail kam aus dem Nichts.");
});

test("the local playtest archive replaces by id and stays bounded", () => {
  const storage = memoryStorage();
  const first = report(0, {}, {}, 0.2);
  storePlaytestReport(storage, first);
  storePlaytestReport(storage, withPlaytestAnswers(first, { fairness: 6 }, ""));
  assert.deepEqual(readPlaytestArchive(storage).map((entry) => entry.ratings), [{ fairness: 6 }]);
  for (let minute = 1; minute <= PLAYTEST_ARCHIVE_LIMIT + 5; minute += 1) {
    storePlaytestReport(storage, report(minute, {}, {}, 0.2));
  }
  const archive = readPlaytestArchive(storage);
  assert.equal(archive.length, PLAYTEST_ARCHIVE_LIMIT);
  assert.equal(archive.at(-1)?.createdAt, "2026-12-12T19:05:00.000Z");
  storage.values.set(PLAYTEST_ARCHIVE_STORAGE_KEY, "{broken");
  assert.deepEqual(readPlaytestArchive(storage), []);
});

test("the playtest summary groups by rule set and checks the M1 gate", () => {
  const legacyA = { botRules: "legacy" as const, blind: { ...MATCH.blind!, label: "A" as const } };
  const reports = [
    report(0, legacyA, { difficulty: 5, fairness: 3, hectic: 6, replay: 4 }, 0.4),
    report(10, {}, { difficulty: 4, fairness: 5, hectic: 5, replay: 6 }, 0.2),
    report(20, legacyA, { difficulty: 5, fairness: 4, hectic: 6, replay: 4 }, 0.5),
    report(30, {}, { difficulty: 4, fairness: 5, hectic: 4, replay: 5 }, 0.1),
    report(40, { redBotDifficulty: "casual", blind: null }, { difficulty: 2, fairness: 6, hectic: 3, replay: 5 }, 0),
    report(50, { redBotDifficulty: "strong", blind: null }, { difficulty: 6, fairness: 4, hectic: 6, replay: 5 }, 0.3),
  ];
  // Archive exports and single files overlap; duplicates collapse to the answered copy.
  const unanswered = { ...reports[1]!, ratings: {} };
  const collected = collectPlaytestReports([unanswered, reports, { kind: "other" }]);
  assert.equal(collected.length, 6);
  assert.deepEqual(collected[1]?.ratings, reports[1]?.ratings);

  const groups = groupPlaytestReports(collected);
  assert.deepEqual(groups.map((group) => [group.key, group.matches]), [
    ["legacy/normal", 2],
    ["v2/casual", 1],
    ["v2/normal", 2],
    ["v2/strong", 1],
  ]);
  assert.equal(groups[0]?.ratings.fairness, 3.5);
  assert.equal(groups[0]?.instantDeathShare, 0.45);
  assert.equal(groups[0]?.meanLifetimeSeconds, 15);

  assert.deepEqual(checkM1Gate(collected).map((check) => check.status), [
    "erfüllt",
    "erfüllt",
    "erfüllt",
    "erfüllt",
    "erfüllt",
  ]);
  assert.deepEqual(checkM1Gate([]).map((check) => check.status), [
    "keine Daten",
    "keine Daten",
    "keine Daten",
    "keine Daten",
    "keine Daten",
  ]);

  const markdown = formatPlaytestSummaryMarkdown(collected);
  assert.match(markdown, /\| legacy\/normal \| 2 \| 5 \| 3,5 \| 6 \| 4 \|/);
  assert.match(markdown, /\| v2 ist mindestens 1 Punkt fairer als legacy \(Normal\) \| erfüllt \| Fairness v2 5 vs\. legacy 3,5 \|/);
  assert.match(markdown, /B \(2\/6\)/);
});
