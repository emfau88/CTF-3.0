import {
  BOT_DUEL_DEFAULT_DUELS_PER_CELL,
  formatBotDuelMarkdown,
  runBotDuelBenchmark,
} from "../tests/bot-duel-benchmark";
import {
  readBotRulesOption,
  readGitMetadata,
  readIntegerOption,
  writeDiagnosticsArtifacts,
} from "./diagnosticsOutput";

const duelsPerCell = readIntegerOption("--duels", BOT_DUEL_DEFAULT_DUELS_PER_CELL);
const botRules = readBotRulesOption();
// Calibration needs large samples: 40 duels per cell vary by about ±8 points.
if (duelsPerCell < 1 || duelsPerCell > 1_000) {
  throw new Error("--duels must be between 1 and 1000.");
}

const timestamp = new Date().toISOString();
const runId = timestamp.replace(/[:.]/g, "-");
const git = readGitMetadata();
const startedAt = Date.now();
const report = runBotDuelBenchmark({ duelsPerCell, botRules });
const elapsedSeconds = Math.round((Date.now() - startedAt) / 100) / 10;
const json = `${JSON.stringify({ runId, timestamp, git, elapsedSeconds, ...report }, null, 2)}\n`;
const markdown = formatBotDuelMarkdown(report, {
  runId,
  timestamp,
  gitCommit: git.commit,
  gitDirty: git.dirty,
});
// Legacy keeps the baseline location; other rule sets get their own folder.
const directory = writeDiagnosticsArtifacts(
  botRules === "legacy" ? ["duel"] : ["duel", botRules],
  runId,
  json,
  markdown,
);
process.stdout.write([
  `Bot duel benchmark ${runId} (bot rules: ${botRules})`,
  `${report.cells.length} cells x ${duelsPerCell} duels in ${elapsedSeconds} s`,
  `JSON: ${directory}/latest.json`,
  `Markdown: ${directory}/latest.md`,
  "",
].join("\n"));
