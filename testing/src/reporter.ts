/**
 * reporter.ts
 * -----------
 * Formats TestResult[] into a human-readable console report and an optional
 * JSON file, then returns a TestSummary object.
 */

import fs from "node:fs";
import path from "node:path";
import type { EvalResult, PipelineResult, TestResult, TestSummary } from "./types";

// ---------------------------------------------------------------------------
// ANSI color helpers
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

function truncateLines(text: string, maxLines: number): string {
  if (!text) return "";
  const lines = text.split("\n");
  if (lines.length <= maxLines) return text;
  return lines.slice(0, maxLines).join("\n") + `\n… (+${lines.length - maxLines} more lines)`;
}

// ---------------------------------------------------------------------------
// Build summary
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
      results.length > 0 ? `${((passed / results.length) * 100).toFixed(1)}%` : "N/A",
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
    console.log(`${indent}  ${c.dim}Expected: ${ev.expected.join(", ")}${c.reset}`);
  }
  if (ev.actual && ev.actual.length > 0) {
    console.log(`${indent}  ${c.dim}Actual  : ${ev.actual.join(", ")}${c.reset}`);
  }
  if (ev.metrics) {
    for (const [key, value] of Object.entries(ev.metrics)) {
      console.log(`${indent}  ${c.dim}${key.padEnd(14)}: ${value}${c.reset}`);
    }
  }
}

function printArtefact(label: string, body: string, indent = "      "): void {
  if (!body) return;
  console.log(`${indent}${c.dim}${label}:${c.reset}`);
  const snippet = truncateLines(body, 15);
  for (const line of snippet.split("\n")) {
    console.log(`${indent}${c.dim}│ ${line}${c.reset}`);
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
        `${statusLabel}  ${c.dim}(${formatMs(result.response.totalDurationMs)})${c.reset}`
    );

    const p = result.response;
    if (p.identify.error) console.log(`    ${c.red}Identify error : ${p.identify.error}${c.reset}`);
    if (p.generate.error) console.log(`    ${c.red}Generate error : ${p.generate.error}${c.reset}`);
    if (p.translate.error) console.log(`    ${c.red}Translate error: ${p.translate.error}${c.reset}`);

    printEval("MITRE techniques identified", result.evaluations.correctTechniquesIdentified);
    printEval("TTP agent invoked (identify)", result.evaluations.correctAgentsInvoked);

    printEval("SIGMA rule generated (step 1)", result.evaluations.sigmaRuleGenerated);
    printArtefact("Generated SIGMA", p.generate.sigmaRule);

    printEval("SPL rule translated (step 2)", result.evaluations.splRuleTranslated);
    printArtefact("Translated SPL", p.translate.splRule);

    printEval("Semantic match vs golden (step 3)", result.evaluations.semanticMatch);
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
  const errLine = summary.errors > 0 ? `${c.yellow}${summary.errors} errored${c.reset}` : `0 errored`;

  console.log(`  Total    : ${total}`);
  console.log(`  Results  : ${passLine}, ${failLine}, ${errLine}`);
  console.log(`  Pass rate: ${c.bold}${summary.passRate}${c.reset}`);
  console.log(`  Duration : ${formatMs(summary.totalDurationMs)}`);

  const checkStats = (key: keyof TestSummary["results"][0]["evaluations"]) => {
    const passed = summary.results.filter((r) => r.evaluations[key].passed).length;
    return `${passed}/${total}`;
  };

  console.log();
  console.log("  Per-check scores:");
  console.log(`    MITRE identification  : ${checkStats("correctTechniquesIdentified")}`);
  console.log(`    TTP agent (identify)  : ${checkStats("correctAgentsInvoked")}`);
  console.log(`    SIGMA generated       : ${checkStats("sigmaRuleGenerated")}`);
  console.log(`    SPL translated        : ${checkStats("splRuleTranslated")}`);
  console.log(`    Semantic match        : ${checkStats("semanticMatch")}`);

  // Aggregate MITRE hit rate / false-positive rate across all cases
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

  // Average cosine across semantic-match checks that actually computed one
  const cosines = summary.results
    .map((r) => r.evaluations.semanticMatch.metrics?.["Cosine"])
    .filter((v): v is string => typeof v === "string")
    .map((v) => parseFloat(v))
    .filter((n) => !isNaN(n));
  if (cosines.length > 0) {
    const avg = cosines.reduce((a, b) => a + b, 0) / cosines.length;
    console.log();
    console.log("  Semantic match aggregate:");
    console.log(`    Avg cosine (n=${cosines.length}): ${avg.toFixed(4)}`);
  }
  console.log();
}

// ---------------------------------------------------------------------------
// JSON / file output
// ---------------------------------------------------------------------------

function slimPipeline(p: PipelineResult): PipelineResult {
  return {
    ...p,
    identify: { ...p.identify, rawEvents: [] },
    generate: { ...p.generate, rawEvents: [] },
    translate: { ...p.translate, rawEvents: [] },
  };
}

export function writeSummaryToFile(summary: TestSummary, outputPath?: string): string {
  const filePath = outputPath ?? path.join(process.cwd(), "test-results.json");

  const slim = {
    ...summary,
    results: summary.results.map((r) => ({
      ...r,
      response: slimPipeline(r.response),
    })),
  };

  fs.writeFileSync(filePath, JSON.stringify(slim, null, 2), "utf-8");
  return filePath;
}
