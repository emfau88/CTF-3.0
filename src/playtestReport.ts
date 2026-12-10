import type { BotRulesVersion, PlaytestTelemetrySummary } from "./core";
import type { BlindTestSlot } from "./labBlindTest";
import type { LabStorage } from "./labSettings";

/**
 * Owner playtest report: match facts, telemetry and the four questionnaire
 * ratings. Reports stay on the device; they are only ever written to
 * localStorage and offered as a JSON download. There is no network transfer.
 */

/** Result dialog → scene: "send me this match's telemetry". */
export const PLAYTEST_REQUEST_EVENT = "v2-playtest-request";
/** Scene → result dialog: `detail` is a `PlaytestTelemetrySummary`. */
export const PLAYTEST_TELEMETRY_EVENT = "v2-playtest-telemetry";

export const PLAYTEST_ARCHIVE_STORAGE_KEY = "core-arena.lab.playtests.v1";
export const PLAYTEST_ARCHIVE_LIMIT = 60;

export const PLAYTEST_RATING_QUESTIONS = [
  { id: "difficulty", label: "Schwierigkeit", low: "sehr leicht", high: "sehr schwer" },
  { id: "fairness", label: "Fairness", low: "sehr unfair", high: "sehr fair" },
  { id: "hectic", label: "Hektik", low: "sehr ruhig", high: "sehr hektisch" },
  { id: "replay", label: "Lust auf noch ein Match", low: "gar keine", high: "sehr große" },
] as const;

export type PlaytestRatingId = typeof PLAYTEST_RATING_QUESTIONS[number]["id"];
export type PlaytestRatings = Partial<Record<PlaytestRatingId, number>>;

export interface PlaytestMatchInfo {
  readonly mapId: string;
  readonly mode: string;
  readonly blueTeamSize: number;
  readonly redTeamSize: number;
  readonly blueBotDifficulty: string;
  readonly redBotDifficulty: string;
  readonly botRules: BotRulesVersion;
  readonly blind: Pick<BlindTestSlot, "runId" | "label" | "matchNumber" | "total"> | null;
  readonly context: "quick-play" | "league" | "qualifier";
  readonly outcome: "win" | "loss" | "draw";
  readonly blueScore: number;
  readonly redScore: number;
}

export interface PlaytestReport {
  readonly kind: "core-arena-playtest";
  readonly schemaVersion: 1;
  readonly id: string;
  readonly createdAt: string;
  readonly match: PlaytestMatchInfo;
  readonly ratings: PlaytestRatings;
  readonly comment: string;
  readonly telemetry: PlaytestTelemetrySummary | null;
}

export function createPlaytestReport(input: {
  readonly match: PlaytestMatchInfo;
  readonly telemetry: PlaytestTelemetrySummary | null;
  readonly now?: Date;
}): PlaytestReport {
  const createdAt = (input.now ?? new Date()).toISOString();
  return {
    kind: "core-arena-playtest",
    schemaVersion: 1,
    id: `${createdAt.replace(/[:.]/g, "-")}-${input.match.mapId}-${input.match.mode}`,
    createdAt,
    match: input.match,
    ratings: {},
    comment: "",
    telemetry: input.telemetry,
  };
}

export function withPlaytestAnswers(
  report: PlaytestReport,
  ratings: PlaytestRatings,
  comment: string,
): PlaytestReport {
  const clean: PlaytestRatings = {};
  for (const question of PLAYTEST_RATING_QUESTIONS) {
    const value = ratings[question.id];
    if (typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 7) {
      clean[question.id] = value;
    }
  }
  return { ...report, ratings: clean, comment: comment.trim().slice(0, 2_000) };
}

export function playtestReportFileName(report: PlaytestReport): string {
  const variant = report.match.blind ? `-variante-${report.match.blind.label}` : "";
  return `core-arena-playtest-${report.id}${variant}.json`;
}

export function isPlaytestReport(value: unknown): value is PlaytestReport {
  const record = value as Partial<PlaytestReport> | null;
  return Boolean(
    record &&
      record.kind === "core-arena-playtest" &&
      record.schemaVersion === 1 &&
      typeof record.id === "string" &&
      record.match &&
      typeof record.match.mapId === "string",
  );
}

/** Reports kept on this device, newest last. */
export function readPlaytestArchive(storage: LabStorage | null): PlaytestReport[] {
  try {
    const parsed: unknown = JSON.parse(storage?.getItem(PLAYTEST_ARCHIVE_STORAGE_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter(isPlaytestReport) : [];
  } catch {
    return [];
  }
}

/** Inserts or replaces a report by id; keeps the newest `PLAYTEST_ARCHIVE_LIMIT`. */
export function storePlaytestReport(
  storage: LabStorage | null,
  report: PlaytestReport,
): readonly PlaytestReport[] {
  const archive = readPlaytestArchive(storage).filter((entry) => entry.id !== report.id);
  archive.push(report);
  const kept = archive.slice(-PLAYTEST_ARCHIVE_LIMIT);
  try {
    storage?.setItem(PLAYTEST_ARCHIVE_STORAGE_KEY, JSON.stringify(kept));
  } catch {
    // Full or blocked storage: the download still works.
  }
  return kept;
}
