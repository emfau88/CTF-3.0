import {
  formatMapQualityProbeMarkdown,
  MAP_PROBE_DEFAULT_SLIDE_RUNS,
  runMapQualityProbe,
} from "../tests/map-quality-probe";
import {
  readGitMetadata,
  readIntegerOption,
  writeDiagnosticsArtifacts,
} from "./diagnosticsOutput";

const slideRuns = readIntegerOption("--slide-runs", MAP_PROBE_DEFAULT_SLIDE_RUNS);
if (slideRuns < 8 || slideRuns > 10_000) {
  throw new Error("--slide-runs must be between 8 and 10000.");
}

const timestamp = new Date().toISOString();
const runId = timestamp.replace(/[:.]/g, "-");
const git = readGitMetadata();
const report = runMapQualityProbe({ slideRuns });
const json = `${JSON.stringify({ runId, timestamp, git, ...report }, null, 2)}\n`;
const markdown = formatMapQualityProbeMarkdown(report, {
  runId,
  timestamp,
  gitCommit: git.commit,
  gitDirty: git.dirty,
});
const directory = writeDiagnosticsArtifacts(["maps"], runId, json, markdown);
const lines = report.maps.map((map) =>
  `${map.mapId.padEnd(24)} walk=${map.walkableAreaShare}% snags=${map.slide.snagShareOfContacts}% falseOpenings=${map.falseOpenings.length} tight=${map.tightPassages.length} unreachable=${map.unreachable.length}`
);
process.stdout.write([
  `Map quality probe ${runId}`,
  ...lines,
  `JSON: ${directory}/latest.json`,
  `Markdown: ${directory}/latest.md`,
  "",
].join("\n"));
