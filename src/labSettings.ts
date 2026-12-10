import type { BotRulesVersion } from "./core";
import { LAB_BLIND_TEST_STORAGE_KEY, type BlindTestSlot } from "./labBlindTest";

/**
 * Lab switches for owner playtests. They are opt-in, stored locally and never
 * change the public default experience unless someone sets them on purpose.
 *
 * Set them with `?lab=` on any page, for example:
 * - `?lab=bots-v2` – play against the new bot rules
 * - `?lab=bots-v2,telemetry` – additionally record playtest data
 * - `?lab=blind,telemetry` – blind A/B comparison (see `labBlindTest.ts`)
 * - `?lab=off` – back to the normal game
 */
export interface LabSettings {
  readonly botRules: BotRulesVersion;
  readonly telemetry: boolean;
  /** Blind A/B test: the bot rules come from the hidden test sequence. */
  readonly blind: boolean;
}

export const LAB_SETTINGS_STORAGE_KEY = "core-arena.lab.v1";
export const LAB_URL_PARAM = "lab";

export const DEFAULT_LAB_SETTINGS: LabSettings = {
  botRules: "legacy",
  telemetry: false,
  blind: false,
};

export type LabStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** Parses a `lab` URL value. Unknown tokens are ignored; `off` resets everything. */
export function parseLabParam(raw: string): LabSettings {
  const tokens = raw
    .split(",")
    .map((token) => token.trim().toLowerCase())
    .filter((token) => token.length > 0);
  if (tokens.includes("off")) return DEFAULT_LAB_SETTINGS;
  return {
    botRules: tokens.includes("bots-v2")
      ? "v2"
      : DEFAULT_LAB_SETTINGS.botRules,
    telemetry: tokens.includes("telemetry"),
    blind: tokens.includes("blind"),
  };
}

export function serializeLabSettings(settings: LabSettings): string {
  const tokens = [
    ...(settings.botRules === "v2" ? ["bots-v2"] : []),
    ...(settings.telemetry ? ["telemetry"] : []),
    ...(settings.blind ? ["blind"] : []),
  ];
  return tokens.length > 0 ? tokens.join(",") : "off";
}

export function isLabActive(settings: LabSettings): boolean {
  return settings.botRules !== DEFAULT_LAB_SETTINGS.botRules ||
    settings.telemetry !== DEFAULT_LAB_SETTINGS.telemetry ||
    settings.blind !== DEFAULT_LAB_SETTINGS.blind;
}

/**
 * Applies a `lab` URL parameter (and persists it) or falls back to the stored
 * settings. Storage failures fall back to defaults instead of breaking the game.
 */
export function loadLabSettings(
  search: string = readWindowSearch(),
  storage: LabStorage | null = readWindowStorage(),
): LabSettings {
  const raw = new URLSearchParams(search).get(LAB_URL_PARAM);
  if (raw !== null) {
    const settings = parseLabParam(raw);
    try {
      if (isLabActive(settings)) {
        storage?.setItem(LAB_SETTINGS_STORAGE_KEY, serializeLabSettings(settings));
      } else {
        storage?.removeItem(LAB_SETTINGS_STORAGE_KEY);
      }
      // A lab URL without `blind` ends any running blind test.
      if (!settings.blind) storage?.removeItem(LAB_BLIND_TEST_STORAGE_KEY);
    } catch {
      // Storage may be unavailable (privacy mode); the URL still applies.
    }
    return settings;
  }
  try {
    const stored = storage?.getItem(LAB_SETTINGS_STORAGE_KEY);
    return stored ? parseLabParam(stored) : DEFAULT_LAB_SETTINGS;
  } catch {
    return DEFAULT_LAB_SETTINGS;
  }
}

/**
 * Badge text. In blind mode it names only the variant, never the rule set.
 */
export function describeLabSettings(
  settings: LabSettings,
  blindSlot?: BlindTestSlot | null,
): string {
  const rules = !settings.blind
    ? [settings.botRules === "v2" ? "Bots v2" : "Bots legacy"]
    : blindSlot
    ? ["Blindtest", `Variante ${blindSlot.label}`, `Match ${blindSlot.matchNumber}/${blindSlot.total}`]
    : ["Blindtest abgeschlossen"];
  return [
    "LAB",
    ...rules,
    ...(settings.telemetry ? ["Telemetry"] : []),
  ].join(" · ");
}

/**
 * Bot rules for the next match: the blind slot while a blind test runs,
 * otherwise the explicit lab setting.
 */
export function resolveLabBotRules(
  settings: LabSettings,
  blindSlot?: BlindTestSlot | null,
): BotRulesVersion {
  return settings.blind && blindSlot ? blindSlot.botRules : settings.botRules;
}

function readWindowSearch(): string {
  return typeof window === "undefined" ? "" : window.location.search;
}

export function readWindowStorage(): LabStorage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}
