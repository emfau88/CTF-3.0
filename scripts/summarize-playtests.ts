import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { collectPlaytestReports, formatPlaytestSummaryMarkdown } from "./playtestSummary";
import { readStringOption } from "./diagnosticsOutput";

/**
 * Usage: npm run playtest:summary -- <file-or-folder> [...] [--out bericht.md]
 * Reads exported playtest JSON files (single reports or "Alle auf diesem
 * Gerät" archives) and prints the M1 evaluation as Markdown.
 */
const out = readStringOption("--out", "");
const inputs = process.argv.slice(2).filter((arg, index, all) =>
  !arg.startsWith("--") && all[index - 1] !== "--out"
);
if (inputs.length === 0) {
  console.error("Usage: npm run playtest:summary -- <file-or-folder> [...] [--out report.md]");
  process.exit(1);
}

const files = inputs.flatMap((input) =>
  statSync(input).isDirectory()
    ? readdirSync(input)
      .filter((name) => name.endsWith(".json"))
      .map((name) => join(input, name))
    : [input]
);
const parsed = files.flatMap((file) => {
  try {
    return [JSON.parse(readFileSync(file, "utf8")) as unknown];
  } catch (error) {
    console.error(`Skipping ${file}: ${(error as Error).message}`);
    return [];
  }
});
const reports = collectPlaytestReports(parsed);
const markdown = formatPlaytestSummaryMarkdown(reports);
if (out) {
  writeFileSync(out, markdown, "utf8");
  console.log(`${reports.length} playtests from ${files.length} files → ${out}`);
} else {
  console.log(markdown);
}
