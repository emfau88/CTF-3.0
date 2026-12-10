import type { BotRulesVersion } from "./core";
import {
  currentBlindTestSlot,
  loadBlindTest,
  type BlindTestSlot,
  type BlindTestState,
} from "./labBlindTest";
import {
  loadLabSettings,
  readWindowStorage,
  resolveLabBotRules,
  type LabSettings,
  type LabStorage,
} from "./labSettings";

/** Everything the match page needs to know about active lab switches. */
export interface LabSession {
  readonly settings: LabSettings;
  readonly blindTest: BlindTestState | null;
  readonly blindSlot: BlindTestSlot | null;
  /** Bot rules for this match. */
  readonly botRules: BotRulesVersion;
}

export function loadLabSession(
  search?: string,
  storage: LabStorage | null = readWindowStorage(),
): LabSession {
  const settings = loadLabSettings(search, storage);
  const blindTest = settings.blind ? loadBlindTest(storage) : null;
  const blindSlot = blindTest ? currentBlindTestSlot(blindTest) : null;
  return {
    settings,
    blindTest,
    blindSlot,
    botRules: resolveLabBotRules(settings, blindSlot),
  };
}
