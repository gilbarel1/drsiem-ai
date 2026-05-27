/**
 * reporter.ts
 * -----------
 * Console + JSON output for a per-agent test run.
 */

import fs from "node:fs";
import path from "node:path";
import type {
  AgentKey,
  EvalCheck,
  RunSummary,
  TestResult,
} from "./types";

const isTTY = process.stdout.isTTY ?? false;

const c = {
  reset: isTTY ? "\x1b[0m" : "",
  bold: isTTY ? "\x1b[1m" : "",
  dim: isTTY ? "\x1b[2m" : "",
  green: isTTY ? "\x1b[32m" : "",
  red: isTTY ? "\x1b[31m" : "",
  yellow: isTTY ? "\x1b[33m" : "",
  cyan: isTTY ? "\x1b[36m" : "",
};

const CHECK = `${c.green}✓${c.reset}`;
const CROSS = `${c.red}✗${c.reset}`;
const WARN = `${c.yellow}⚠${c.reset}`;

function statusIcon(r: TestResult): string {
  if (r.status === "pass") return CHECK;
  if (r.status === "error") return WARN;
  return CROSS;
}

function formatMs(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function truncateLines(text: string, maxLines: number): string {
  if (!text) return "";
  const lines = text.split("\n");
  if (lines.length <= maxLines) return text;
  return (
    lines.slice(0, maxLines).join("\n") +
    `\n… (+${lines.length - maxLines} more lines)`
  );
}

function checkIcon(check: EvalCheck): string {
  if (!check.passed) return CROSS;
  if (check.severity === "warn") return WARN;
  return CHECK;
}

function printCheck(check: EvalCheck, indent = "    "): void {
  console.log(`${indent}${checkIcon(check)} ${check.label}: ${check.reason}`);
  if (check.metrics) {
    for (const [k, v] of Object.entries(check.metrics)) {
      console.log(`${indent}  ${c.dim}${k.padEnd(16)}: ${v}${c.reset}`);
    }
  }
}

export function printDetailedReport(results: TestResult[]): void {
  console.log();
  console.log(`${c.bold}${c.cyan}════════════════════════════════════════${c.reset}`);
  console.log(`${c.bold}${c.cyan}  Detailed Results${c.reset}`);
  console.log(`${c.bold}${c.cyan}════════════════════════════════════════${c.reset}`);

  for (const r of results) {
    const icon = statusIcon(r);
    const statusLabel =
      r.status === "pass"
        ? `${c.green}PASS${c.reset}`
        : r.status === "error"
        ? `${c.yellow}ERROR${c.reset}`
        : `${c.red}FAIL${c.reset}`;
    console.log();
    console.log(
      `${icon} ${c.bold}[${r.id}] ${r.label}${c.reset}  ${statusLabel}  ` +
        `${c.dim}(${formatMs(r.response.durationMs)})${c.reset}`
    );
    if (r.response.error) {
      console.log(`    ${c.red}Request error: ${r.response.error}${c.reset}`);
    }
    if (r.response.agentsInvoked.length > 0) {
      console.log(
        `    ${c.dim}Agents: ${r.response.agentsInvoked.join(", ")}${c.reset}`
      );
    }
    for (const check of r.checks) printCheck(check);
    if (r.extracted) {
      console.log(`    ${c.dim}Extracted (truncated):${c.reset}`);
      for (const line of truncateLines(r.extracted, 12).split("\n")) {
        console.log(`    ${c.dim}│ ${line}${c.reset}`);
      }
    }
  }
}

export function buildSummary(
  agent: AgentKey,
  results: TestResult[],
  startedAt: number,
  finishedAt: number,
  concurrency: number,
  extraConfig: Record<string, unknown>
): RunSummary {
  const passed = results.filter((r) => r.status === "pass").length;
  const errors = results.filter((r) => r.status === "error").length;
  const failed = results.filter((r) => r.status === "fail").length;
  return {
    agent,
    startedAt: new Date(startedAt).toISOString(),
    finishedAt: new Date(finishedAt).toISOString(),
    totalDurationMs: finishedAt - startedAt,
    totalTests: results.length,
    passed,
    failed,
    errors,
    passRate:
      results.length > 0
        ? `${((passed / results.length) * 100).toFixed(1)}%`
        : "N/A",
    concurrency,
    config: extraConfig,
    results,
  };
}

export function printSummary(summary: RunSummary): void {
  console.log();
  console.log(`${c.bold}${c.cyan}════════════════════════════════════════${c.reset}`);
  console.log(`${c.bold}${c.cyan}  ${summary.agent} — Summary${c.reset}`);
  console.log(`${c.bold}${c.cyan}════════════════════════════════════════${c.reset}`);

  const passLine = `${c.green}${summary.passed} passed${c.reset}`;
  const failLine =
    summary.failed > 0 ? `${c.red}${summary.failed} failed${c.reset}` : `0 failed`;
  const errLine =
    summary.errors > 0
      ? `${c.yellow}${summary.errors} errored${c.reset}`
      : `0 errored`;

  console.log(`  Total       : ${summary.totalTests}`);
  console.log(`  Results     : ${passLine}, ${failLine}, ${errLine}`);
  console.log(`  Pass rate   : ${c.bold}${summary.passRate}${c.reset}`);
  console.log(`  Duration    : ${formatMs(summary.totalDurationMs)}`);
  console.log(`  Concurrency : ${summary.concurrency}`);
  console.log();
}

function slimResult(r: TestResult): TestResult {
  return {
    ...r,
    response: { ...r.response, rawEvents: [] },
  };
}

export function writeSummaryToFile(
  summary: RunSummary,
  resultsDir: string
): string {
  if (!fs.existsSync(resultsDir)) {
    fs.mkdirSync(resultsDir, { recursive: true });
  }
  const safeTs = summary.finishedAt.replace(/[:.]/g, "-");
  const filePath = path.join(resultsDir, `${summary.agent}-${safeTs}.json`);
  const slim: RunSummary = {
    ...summary,
    results: summary.results.map(slimResult),
  };
  fs.writeFileSync(filePath, JSON.stringify(slim, null, 2), "utf-8");
  return filePath;
}
