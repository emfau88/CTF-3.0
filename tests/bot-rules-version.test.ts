import assert from "node:assert/strict";
import test from "node:test";
import {
  BOT_DIFFICULTY_PROFILES,
  BOT_DIFFICULTY_PROFILES_V2,
  createArenaBotControllerGroup,
  createArenaRoster,
  HELIX_CANOPY_V2,
  isBotRulesVersion,
  resolveBotDifficultyProfile,
} from "../src/core";

test("legacy bot rules resolve to the shipped difficulty profiles", () => {
  for (const id of ["casual", "normal", "strong"] as const) {
    assert.equal(resolveBotDifficultyProfile(id), BOT_DIFFICULTY_PROFILES[id]);
    assert.equal(resolveBotDifficultyProfile(id, "legacy"), BOT_DIFFICULTY_PROFILES[id]);
    assert.equal(BOT_DIFFICULTY_PROFILES[id].rules, "legacy");
    assert.equal(resolveBotDifficultyProfile(id, "v2"), BOT_DIFFICULTY_PROFILES_V2[id]);
    assert.equal(BOT_DIFFICULTY_PROFILES_V2[id].rules, "v2");
    assert.equal(BOT_DIFFICULTY_PROFILES_V2[id].id, id);
  }
  assert.equal(isBotRulesVersion("v2"), true);
  assert.equal(isBotRulesVersion("v3"), false);
});

test("bot controller groups default to legacy rules and accept v2", () => {
  const participants = createArenaRoster(2).filter((participant) =>
    participant.actorId !== "blue-player"
  );
  const shipped = createArenaBotControllerGroup({
    modeId: "team-deathmatch",
    map: HELIX_CANOPY_V2,
    participants,
    humanActorIds: ["blue-player"],
  });
  assert.equal(shipped.botRules, "legacy");
  const lab = createArenaBotControllerGroup({
    modeId: "team-deathmatch",
    map: HELIX_CANOPY_V2,
    participants,
    humanActorIds: ["blue-player"],
    botRules: "v2",
  });
  assert.equal(lab.botRules, "v2");
  assert.equal(lab.size, shipped.size);
});
