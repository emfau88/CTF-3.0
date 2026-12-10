import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { isBotRulesVersion, type BotRulesVersion } from "../src/core";

export interface DiagnosticsGitMetadata {
  readonly commit: string;
  readonly branch: string;
  readonly dirty: boolean;
}

export function readGitMetadata(): DiagnosticsGitMetadata {
  const read = (args: readonly string[]): string =>
    execFileSync("git", args, {
      cwd: process.cwd(),
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  try {
    return {
      commit: read(["rev-parse", "HEAD"]),
      branch: read(["branch", "--show-current"]),
      dirty: read(["status", "--porcelain"]).length > 0,
    };
  } catch {
    return { commit: "unavailable", branch: "unavailable", dirty: true };
  }
}

export function readIntegerOption(name: string, fallback: number): number {
  const index = process.argv.indexOf(name);
  if (index < 0) return fallback;
  const parsed = Number(process.argv[index + 1]);
  if (!Number.isInteger(parsed)) throw new Error(`${name} requires an integer value.`);
  return parsed;
}

export function readStringOption(name: string, fallback: string): string {
  const index = process.argv.indexOf(name);
  if (index < 0) return fallback;
  const value = process.argv[index + 1];
  if (!value || value.startsWith("--")) throw new Error(`${name} requires a value.`);
  return value;
}

export function readBotRulesOption(): BotRulesVersion {
  const value = readStringOption("--bot-rules", "legacy");
  if (!isBotRulesVersion(value)) {
    throw new Error("--bot-rules must be legacy or v2.");
  }
  return value;
}

/** Writes latest.json, latest.md and a timestamped history copy. */
export function writeDiagnosticsArtifacts(
  segments: readonly string[],
  runId: string,
  json: string,
  markdown: string,
): string {
  const outputDirectory = join(process.cwd(), "diagnostics", ...segments);
  const historyDirectory = join(outputDirectory, "history");
  mkdirSync(historyDirectory, { recursive: true });
  writeFileSync(join(outputDirectory, "latest.json"), json, "utf8");
  writeFileSync(join(outputDirectory, "latest.md"), markdown, "utf8");
  writeFileSync(join(historyDirectory, `${runId}.json`), json, "utf8");
  return ["diagnostics", ...segments].join("/");
}
