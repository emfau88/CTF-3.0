import {
  isPlaytestReport,
  PLAYTEST_RATING_QUESTIONS,
  type PlaytestRatingId,
  type PlaytestReport,
} from "../src/playtestReport";

/**
 * Summarises exported owner playtest reports (M1 gate, see the
 * implementation plan section C4). Pure, so it can be unit tested.
 */

export interface PlaytestGroupSummary {
  readonly key: string;
  readonly botRules: string;
  readonly difficulty: string;
  readonly matches: number;
  readonly ratings: Readonly<Record<PlaytestRatingId, number | null>>;
  readonly deathsPerMinute: number | null;
  readonly meanLifetimeSeconds: number | null;
  readonly instantDeathShare: number | null;
  readonly offscreenDamageShare: number | null;
  readonly humanHitRate: number | null;
  readonly botHitRate: number | null;
}

export type GateStatus = "erfüllt" | "nicht erfüllt" | "keine Daten";

export interface PlaytestGateCheck {
  readonly label: string;
  readonly status: GateStatus;
  readonly detail: string;
}

/** Flattens parsed JSON values (single reports or exported arrays) and drops duplicates. */
export function collectPlaytestReports(values: readonly unknown[]): PlaytestReport[] {
  const byId = new Map<string, PlaytestReport>();
  for (const value of values.flatMap((entry) => Array.isArray(entry) ? entry : [entry])) {
    if (!isPlaytestReport(value)) continue;
    const existing = byId.get(value.id);
    if (!existing || answerCount(value) >= answerCount(existing)) byId.set(value.id, value);
  }
  return [...byId.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function groupPlaytestReports(reports: readonly PlaytestReport[]): PlaytestGroupSummary[] {
  const groups = new Map<string, PlaytestReport[]>();
  for (const report of reports) {
    const key = `${report.match.botRules}/${report.match.redBotDifficulty}`;
    groups.set(key, [...(groups.get(key) ?? []), report]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, members]) => summarizeGroup(key, members));
}

export function checkM1Gate(reports: readonly PlaytestReport[]): PlaytestGateCheck[] {
  const normal = reports.filter((report) => report.match.redBotDifficulty === "normal");
  const legacy = summarizeGroup("legacy", normal.filter((report) => report.match.botRules === "legacy"));
  const v2 = summarizeGroup("v2", normal.filter((report) => report.match.botRules === "v2"));
  const easy = summarizeGroup("easy", reports.filter((report) =>
    report.match.botRules === "v2" && report.match.redBotDifficulty === "casual"
  ));
  const hard = summarizeGroup("hard", reports.filter((report) =>
    report.match.botRules === "v2" && report.match.redBotDifficulty === "strong"
  ));
  return [
    compare(
      "v2 ist mindestens 1 Punkt fairer als legacy (Normal)",
      v2.ratings.fairness,
      legacy.ratings.fairness,
      (b, a) => b - a >= 1,
      (b, a) => `Fairness v2 ${fmt(b)} vs. legacy ${fmt(a)}`,
    ),
    compare(
      "Hektik unter v2 nicht höher als unter legacy (Normal)",
      v2.ratings.hectic,
      legacy.ratings.hectic,
      (b, a) => b <= a,
      (b, a) => `Hektik v2 ${fmt(b)} vs. legacy ${fmt(a)}`,
    ),
    compare(
      "Easy-v2 mindestens 2 Punkte leichter als Hard-v2",
      hard.ratings.difficulty,
      easy.ratings.difficulty,
      (h, e) => h - e >= 2,
      (h, e) => `Schwierigkeit Hard ${fmt(h)} vs. Easy ${fmt(e)}`,
    ),
    hard.ratings.fairness === null
      ? { label: "Hard-v2 Fairness mindestens 4", status: "keine Daten", detail: "kein Hard-v2-Match mit Fairness-Wertung" }
      : {
        label: "Hard-v2 Fairness mindestens 4",
        status: hard.ratings.fairness >= 4 ? "erfüllt" : "nicht erfüllt",
        detail: `Fairness Hard-v2 ${fmt(hard.ratings.fairness)}`,
      },
    compare(
      "Anteil Tode < 1 s sinkt unter v2 (Normal)",
      v2.instantDeathShare,
      legacy.instantDeathShare,
      (b, a) => b < a,
      (b, a) => `v2 ${pct(b)} vs. legacy ${pct(a)}`,
    ),
  ];
}

export function formatPlaytestSummaryMarkdown(reports: readonly PlaytestReport[]): string {
  const lines = [
    "# Owner-Spieltest – Auswertung",
    "",
    `- Matches: ${reports.length}`,
    `- Zeitraum: ${reports[0]?.createdAt ?? "–"} bis ${reports.at(-1)?.createdAt ?? "–"}`,
    "- Bewertungen auf der Skala 1–7; Hektik: höher = hektischer.",
    "",
    "## Einzelne Matches",
    "",
    "| # | Zeit | Kontext | Map / Modus | Bots | Regeln | Blind | Ergebnis | Tode/min | Ø Leben s | Tode < 1 s | Ø Angreifer | Off-Screen | Treffer Mensch | Treffer Bots | Schw. | Fair | Hektik | Lust |",
    "| ---: | --- | --- | --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
    ...reports.map((report, index) => {
      const human = report.telemetry?.humans[0];
      return `| ${[
        index + 1,
        report.createdAt.slice(0, 16).replace("T", " "),
        report.match.context,
        `${report.match.mapId} / ${report.match.mode} ${report.match.blueTeamSize}v${report.match.redTeamSize}`,
        report.match.redBotDifficulty,
        report.match.botRules,
        report.match.blind ? `${report.match.blind.label} (${report.match.blind.matchNumber}/${report.match.blind.total})` : "–",
        `${report.match.outcome} ${report.match.blueScore}:${report.match.redScore}`,
        fmt(human?.deathsPerMinute ?? null),
        fmt(seconds(human?.meanLifetimeMs ?? null)),
        pct(human?.instantDeathShare ?? null),
        fmt(human?.meanAttackersBeforeDeath ?? null),
        pct(human?.offscreenDamageShare ?? null),
        pct(human?.hitRate ?? null),
        pct(report.telemetry?.botHitRate ?? null),
        ...PLAYTEST_RATING_QUESTIONS.map((question) => fmt(report.ratings[question.id] ?? null)),
      ].join(" | ")} |`;
    }),
    "",
    "## Mittelwerte nach Regeln und Bot-Stufe",
    "",
    "| Regeln / Stufe | Matches | Schw. | Fair | Hektik | Lust | Tode/min | Ø Leben s | Tode < 1 s | Off-Screen | Treffer Mensch | Treffer Bots |",
    "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
    ...groupPlaytestReports(reports).map((group) => `| ${[
      group.key,
      group.matches,
      ...PLAYTEST_RATING_QUESTIONS.map((question) => fmt(group.ratings[question.id])),
      fmt(group.deathsPerMinute),
      fmt(group.meanLifetimeSeconds),
      pct(group.instantDeathShare),
      pct(group.offscreenDamageShare),
      pct(group.humanHitRate),
      pct(group.botHitRate),
    ].join(" | ")} |`),
    "",
    "## M1-Gate",
    "",
    "| Kriterium | Status | Werte |",
    "| --- | --- | --- |",
    ...checkM1Gate(reports).map((check) => `| ${check.label} | ${check.status} | ${check.detail} |`),
    "",
    "Hinweis: Das sind Daten einer einzelnen Person. Sie ersetzen keine externen Spieltests.",
    "",
  ];
  const comments = reports.filter((report) => report.comment.length > 0);
  if (comments.length > 0) {
    lines.push("## Kommentare", "");
    for (const report of comments) {
      lines.push(`- ${report.createdAt.slice(0, 16).replace("T", " ")} (${report.match.botRules}/${report.match.redBotDifficulty}): ${report.comment.replace(/\s+/g, " ")}`);
    }
    lines.push("");
  }
  return lines.join("\n");
}

function summarizeGroup(key: string, members: readonly PlaytestReport[]): PlaytestGroupSummary {
  const humans = members.flatMap((report) => report.telemetry?.humans[0] ? [report.telemetry.humans[0]] : []);
  const ratings = Object.fromEntries(
    PLAYTEST_RATING_QUESTIONS.map((question) => [
      question.id,
      mean(members.map((report) => report.ratings[question.id] ?? null)),
    ]),
  ) as Record<PlaytestRatingId, number | null>;
  return {
    key,
    botRules: members[0]?.match.botRules ?? "–",
    difficulty: members[0]?.match.redBotDifficulty ?? "–",
    matches: members.length,
    ratings,
    deathsPerMinute: mean(humans.map((human) => human.deathsPerMinute)),
    meanLifetimeSeconds: seconds(mean(humans.map((human) => human.meanLifetimeMs))),
    instantDeathShare: mean(humans.map((human) => human.instantDeathShare)),
    offscreenDamageShare: mean(humans.map((human) => human.offscreenDamageShare)),
    humanHitRate: mean(humans.map((human) => human.hitRate)),
    botHitRate: mean(members.map((report) => report.telemetry?.botHitRate ?? null)),
  };
}

function compare(
  label: string,
  first: number | null,
  second: number | null,
  passes: (first: number, second: number) => boolean,
  describe: (first: number, second: number) => string,
): PlaytestGateCheck {
  if (first === null || second === null) {
    return { label, status: "keine Daten", detail: "zu wenige gewertete Matches" };
  }
  return { label, status: passes(first, second) ? "erfüllt" : "nicht erfüllt", detail: describe(first, second) };
}

function answerCount(report: PlaytestReport): number {
  return Object.keys(report.ratings).length + (report.comment ? 1 : 0);
}

function mean(values: readonly (number | null | undefined)[]): number | null {
  const present = values.filter((value): value is number => typeof value === "number");
  if (present.length === 0) return null;
  return Math.round(present.reduce((sum, value) => sum + value, 0) / present.length * 1000) / 1000;
}

function seconds(ms: number | null): number | null {
  return ms === null ? null : Math.round(ms / 100) / 10;
}

function fmt(value: number | null): string {
  return value === null ? "–" : String(Math.round(value * 100) / 100).replace(".", ",");
}

function pct(value: number | null): string {
  return value === null ? "–" : `${Math.round(value * 100)} %`;
}
