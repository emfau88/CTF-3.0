import {
  BOT_DUEL_DEFAULT_DUELS_PER_CELL,
  formatBotDuelMarkdown,
  runBotDuelBenchmark,
} from "../tests/bot-duel-benchmark";
import {
  readGitMetadata,
  readIntegerOption,
  writeDiagnosticsArtifacts,
} from "./diagnosticsOutput";

const duelsPerCell = readIntegerOption("--duels", BOT_DUEL_DEFAULT_DUELS_PER_CELL);
if (duelsPerCell < 1 || duelsPerCell > 200) {
  throw new Error("--duels must be between 1 and 200.");
}

const timestamp = new Date().toISOString();
const runId = timestamp.replace(/[:.]/g, "-");
const git = readGitMetadata();
const startedAt = Date.now();
const report = runBotDuelBenchmark({ duelsPerCell });
const elapsedSeconds = Math.round((Date.now() - startedAt) / 100) / 10;
const json = `${JSON.stringify({ runId, timestamp, git, elapsedSeconds, ...report }, null, 2)}\n`;
const markdown = formatBotDuelMarkdown(report, {
  runId,
  timestamp,
  gitCommit: git.commit,
  gitDirty: git.dirty,
});
const directory = writeDiagnosticsArtifacts(["duel"], runId, json, markdown);
process.stdout.write([
  `Bot duel benchmark ${runId}`,
  `${report.cells.length} cells x ${duelsPerCell} duels in ${elapsedSeconds} s`,
  `JSON: ${directory}/latest.json`,
  `Markdown: ${directory}/latest.md`,
  "",
].join("\n"));
