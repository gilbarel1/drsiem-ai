/**
 * reporter.ts
 * -----------
 * Formats TestResult[] into a human-readable console report and an optional
 * JSON file, then returns a TestSummary object.
 */

import fs from "node:fs";
import path from "node:path";
import type { EvalResult, TestResult, TestSummary } from "./types";

// ---------------------------------------------------------------------------
// ANSI color helpers (strips gracefully in non-TTY environments)
// ---------------------------------------------------------------------------
const isTTY = process.stdout.isTTY ?? false;

const c = {
  reset: isTTY ? "\x1b[0m" : "",
  bold: isTTY ? "\x1b[1m" : "",
  dim: isTTY ? "\x1b[2m" : "",
  green: isTTY ? "\x1b[32m" : "",
  red: isTTY ? "\x1b[31m" : "",
  yellow: isTTY ? "\x1b[33m" : "",
  cyan: isTTY ? "\x1b[36m" : "",
  magenta: isTTY ? "\x1b[35m" : "",
  white: isTTY ? "\x1b[37m" : "",
};

const CHECK = `${c.green}✓${c.reset}`;
const CROSS = `${c.red}✗${c.reset}`;
const WARN = `${c.yellow}⚠${c.reset}`;

function statusIcon(result: TestResult): string {
  if (result.status === "pass") return CHECK;
  if (result.status === "error") return WARN;
  return CROSS;
}

function evalIcon(ev: EvalResult): string {
  return ev.passed ? CHECK : CROSS;
}

// ---------------------------------------------------------------------------
// Build summary object
// ---------------------------------------------------------------------------

export function buildSummary(results: TestResult[], totalDurationMs: number): TestSummary {
  const passed = results.filter((r) => r.status === "pass").length;
  const errors = results.filter((r) => r.status === "error").length;
  const failed = results.filter((r) => r.status === "fail").length;

  return {
    totalTests: results.length,
    passed,
    failed,
    errors,
    passRate:
      results.length > 0
        ? `${((passed / results.length) * 100).toFixed(1)}%`
        : "N/A",
    totalDurationMs,
    results,
  };
}

// ---------------------------------------------------------------------------
// Console reporter
// ---------------------------------------------------------------------------

function formatMs(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function printEval(label: string, ev: EvalResult, indent = "    "): void {
  const icon = evalIcon(ev);
  console.log(`${indent}${icon} ${label}: ${ev.reason}`);
  if (ev.expected && ev.expected.length > 0) {
    console.log(
      `${indent}  ${c.dim}Expected: ${ev.expected.join(", ")}${c.reset}`
    );
  }
  if (ev.actual && ev.actual.length > 0) {
    console.log(
      `${indent}  ${c.dim}Actual  : ${ev.actual.join(", ")}${c.reset}`
    );
  }
  if (ev.metrics) {
    for (const [key, value] of Object.entries(ev.metrics)) {
      console.log(`${indent}  ${c.dim}${key.padEnd(7)}: ${value}${c.reset}`);
    }
  }
}

export function printDetailedReport(results: TestResult[]): void {
  console.log();
  console.log(`${c.bold}${c.cyan}════════════════════════════════════════${c.reset}`);
  console.log(`${c.bold}${c.cyan}  DrSIEM-AI Test Results – Detailed${c.reset}`);
  console.log(`${c.bold}${c.cyan}════════════════════════════════════════${c.reset}`);

  for (const result of results) {
    const icon = statusIcon(result);
    const statusLabel =
      result.status === "pass"
        ? `${c.green}PASS${c.reset}`
        : result.status === "error"
        ? `${c.yellow}ERROR${c.reset}`
        : `${c.red}FAIL${c.reset}`;

    console.log();
    console.log(
      `${icon} ${c.bold}[${result.testCase.id}] ${result.testCase.name}${c.reset}  ` +
        `${statusLabel}  ${c.dim}(${formatMs(result.response.durationMs)})${c.reset}`
    );

    if (result.response.error) {
      console.log(`    ${c.red}Error: ${result.response.error}${c.reset}`);
    }

    // Individual evaluations
    printEval(
      "SPL rule referenced/validated",
      result.evaluations.validSplunkRuleReturned
    );
    printEval(
      "MITRE techniques identified",
      result.evaluations.correctTechniquesIdentified
    );
    printEval(
      "Expected agents invoked",
      result.evaluations.correctAgentsInvoked
    );

    // Agents that fired
    if (result.response.agentsInvoked.length > 0) {
      console.log(
        `    ${c.dim}Agents: ${result.response.agentsInvoked.join(", ")}${c.reset}`
      );
    }
  }
}

export function printSummary(summary: TestSummary): void {
  const total = summary.totalTests;

  console.log();
  console.log(`${c.bold}${c.cyan}════════════════════════════════════════${c.reset}`);
  console.log(`${c.bold}${c.cyan}  Test Summary${c.reset}`);
  console.log(`${c.bold}${c.cyan}════════════════════════════════════════${c.reset}`);

  const passLine = `${c.green}${summary.passed} passed${c.reset}`;
  const failLine = summary.failed > 0 ? `${c.red}${summary.failed} failed${c.reset}` : `0 failed`;
  const errLine =
    summary.errors > 0
      ? `${c.yellow}${summary.errors} errored${c.reset}`
      : `0 errored`;

  console.log(`  Total    : ${total}`);
  console.log(`  Results  : ${passLine}, ${failLine}, ${errLine}`);
  console.log(`  Pass rate: ${c.bold}${summary.passRate}${c.reset}`);
  console.log(`  Duration : ${formatMs(summary.totalDurationMs)}`);

  // Per-check aggregate
  const checkStats = (key: keyof TestSummary["results"][0]["evaluations"]) => {
    const passed = summary.results.filter((r) => r.evaluations[key].passed).length;
    return `${passed}/${total}`;
  };

  console.log();
  console.log("  Per-check scores:");
  console.log(`    SPL rule validaton    : ${checkStats("validSplunkRuleReturned")}`);
  console.log(`    MITRE identification  : ${checkStats("correctTechniquesIdentified")}`);
  console.log(`    Agents invoked        : ${checkStats("correctAgentsInvoked")}`);

  // Aggregate MITRE hit rate / false-positive rate across all test cases
  let tp = 0;
  let expectedTotal = 0;
  let fp = 0;
  let actualTotal = 0;
  for (const r of summary.results) {
    const expected = (r.testCase.techniques ?? []).map((t) => t.toUpperCase());
    const expectedSet = new Set(expected);
    const actual = r.evaluations.correctTechniquesIdentified.actual ?? [];
    expectedTotal += expected.length;
    actualTotal += actual.length;
    for (const t of expected) if (actual.includes(t)) tp++;
    for (const t of actual) if (!expectedSet.has(t)) fp++;
  }
  const hitRate = expectedTotal > 0 ? ((tp / expectedTotal) * 100).toFixed(1) : "N/A";
  const fpRate = actualTotal > 0 ? ((fp / actualTotal) * 100).toFixed(1) : "N/A";

  console.log();
  console.log("  MITRE aggregate:");
  console.log(`    Hit rate              : ${hitRate}% (${tp}/${expectedTotal})`);
  console.log(`    False-positive rate   : ${fpRate}% (${fp}/${actualTotal})`);
  console.log();
}

// ---------------------------------------------------------------------------
// JSON / file output
// ---------------------------------------------------------------------------

/**
 * Writes the full summary (including raw results) to a JSON file.
 * @param summary The populated TestSummary object.
 * @param outputPath Optional file path; defaults to ./test-results.json
 */
export function writeSummaryToFile(
  summary: TestSummary,
  outputPath?: string
): string {
  const filePath = outputPath ?? path.join(process.cwd(), "test-results.json");

  // Strip the large rawEvents array to keep the file manageable
  const slim = {
    ...summary,
    results: summary.results.map((r) => ({
      ...r,
      response: {
        ...r.response,
        rawEvents: undefined, // omit to reduce file size
      },
    })),
  };

  fs.writeFileSync(filePath, JSON.stringify(slim, null, 2), "utf-8");
  return filePath;
}
