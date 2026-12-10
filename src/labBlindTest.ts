import { isBotRulesVersion, type BotRulesVersion } from "./core";
import type { LabStorage } from "./labSettings";

/**
 * Blind A/B comparison for the M1 owner playtest. The owner plays a fixed
 * sequence of variants A and B; which variant uses the legacy and which the
 * v2 bot rules is drawn at random once per test run and never shown in the
 * game. The exported playtest files contain the mapping for the evaluation.
 *
 * Start with `?lab=blind,telemetry`; a lab URL without `blind` (for example
 * `?lab=off`) ends the run, so the next `?lab=blind,…` starts a fresh one.
 */
export type BlindTestLabel = "A" | "B";

export const LAB_BLIND_TEST_STORAGE_KEY = "core-arena.lab.blind.v1";
export const BLIND_TEST_SEQUENCE: readonly BlindTestLabel[] = ["A", "B", "B", "A", "B", "A"];

export interface BlindTestState {
  readonly version: 1;
  readonly runId: string;
  readonly assignment: Readonly<Record<BlindTestLabel, BotRulesVersion>>;
  readonly completedMatches: number;
}

export interface BlindTestSlot {
  readonly runId: string;
  readonly label: BlindTestLabel;
  readonly botRules: BotRulesVersion;
  readonly matchNumber: number;
  readonly total: number;
}

export function createBlindTestState(
  random: () => number = Math.random,
  now: Date = new Date(),
): BlindTestState {
  const legacyIsA = random() < 0.5;
  return {
    version: 1,
    runId: `blind-${now.toISOString().replace(/[:.]/g, "-")}`,
    assignment: legacyIsA ? { A: "legacy", B: "v2" } : { A: "v2", B: "legacy" },
    completedMatches: 0,
  };
}

/** Reads the running blind test or starts a new one. */
export function loadBlindTest(
  storage: LabStorage | null,
  random: () => number = Math.random,
  now: Date = new Date(),
): BlindTestState {
  try {
    const stored = parseBlindTestState(storage?.getItem(LAB_BLIND_TEST_STORAGE_KEY) ?? null);
    if (stored) return stored;
  } catch {
    // Fall through to a fresh run.
  }
  const created = createBlindTestState(random, now);
  saveBlindTest(storage, created);
  return created;
}

export function currentBlindTestSlot(state: BlindTestState): BlindTestSlot | null {
  const label = BLIND_TEST_SEQUENCE[state.completedMatches];
  if (!label) return null;
  return {
    runId: state.runId,
    label,
    botRules: state.assignment[label],
    matchNumber: state.completedMatches + 1,
    total: BLIND_TEST_SEQUENCE.length,
  };
}

/** Marks the current slot as played; the next match uses the next slot. */
export function completeBlindTestMatch(
  storage: LabStorage | null,
  state: BlindTestState,
): BlindTestState {
  const next: BlindTestState = {
    ...state,
    completedMatches: Math.min(BLIND_TEST_SEQUENCE.length, state.completedMatches + 1),
  };
  saveBlindTest(storage, next);
  return next;
}

export function parseBlindTestState(raw: string | null): BlindTestState | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<BlindTestState> | null;
    if (
      value?.version !== 1 ||
      typeof value.runId !== "string" ||
      !value.assignment ||
      !isBotRulesVersion(value.assignment.A) ||
      !isBotRulesVersion(value.assignment.B) ||
      value.assignment.A === value.assignment.B ||
      typeof value.completedMatches !== "number" ||
      !Number.isInteger(value.completedMatches) ||
      value.completedMatches < 0
    ) {
      return null;
    }
    return {
      version: 1,
      runId: value.runId,
      assignment: { A: value.assignment.A, B: value.assignment.B },
      completedMatches: Math.min(BLIND_TEST_SEQUENCE.length, value.completedMatches),
    };
  } catch {
    return null;
  }
}

function saveBlindTest(storage: LabStorage | null, state: BlindTestState): void {
  try {
    storage?.setItem(LAB_BLIND_TEST_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Without storage the blind test cannot advance; the badge still shows match 1.
  }
}
