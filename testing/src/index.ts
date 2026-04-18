/**
 * index.ts – DrSIEM-AI Test Harness entry point
 * -----------------------------------------------
 * Usage:
 *   bun run src/index.ts [options]
 *
 * Options (env vars, can also be set in .env):
 *   BACKEND_URL          Base URL of the DrSIEM backend   (default: http://localhost:3002)
 *   TEST_SESSION_COOKIE  Full Cookie header string for auth (required)
 *   CSV_PATH             Path to the input CSV file        (default: ./rules_test.csv)
 *   OUTPUT_JSON          Path for the JSON results file    (default: ./test-results.json)
 *   REQUEST_TIMEOUT_MS   Per-request timeout in ms         (default: 120000)
 *   REQUEST_DELAY_MS     Delay between requests in ms      (default: 1500)
 *   TEST_IDS             Comma-separated row IDs to run    (default: all)
 *   VERBOSE              Set to "true" for detailed report  (default: true)
 */

import path from "node:path";
import { config } from "./config";
import { evaluatePipeline } from "./evaluator";
import { loadTestCases } from "./parse-csv";
import {
    buildSummary,
    printDetailedReport,
    printSummary,
    writeSummaryToFile,
} from "./reporter";
import { runAllTestCases } from "./runner";
import type { TestResult } from "./types";

// ---------------------------------------------------------------------------
// Bootstrap
// ---------------------------------------------------------------------------

const isTTY = process.stdout.isTTY ?? false;
const bold = isTTY ? "\x1b[1m" : "";
const cyan = isTTY ? "\x1b[36m" : "";
const reset = isTTY ? "\x1b[0m" : "";
const dim = isTTY ? "\x1b[2m" : "";
const green = isTTY ? "\x1b[32m" : "";
const yellow = isTTY ? "\x1b[33m" : "";

function banner(): void {
  console.log();
  console.log(`${bold}${cyan}╔══════════════════════════════════════╗${reset}`);
  console.log(`${bold}${cyan}║      DrSIEM-AI Test Harness          ║${reset}`);
  console.log(`${bold}${cyan}╚══════════════════════════════════════╝${reset}`);
  console.log();
}

async function main(): Promise<void> {
  banner();

  // ── Config validation ────────────────────────────────────────────────────
  if (!config.sessionCookie) {
    console.error(
      "ERROR: TEST_SESSION_COOKIE is not set.\n" +
        "Please copy your session cookie from the browser and add it to testing/.env\n" +
        "(see testing/.env.example for instructions).\n"
    );
    process.exit(1);
  }

  if (!config.openrouterApiKey) {
    console.error(
      "ERROR: OPENROUTER_API_KEY is not set.\n" +
        "Required for the step-3 semantic similarity check (embeddings + LLM judge).\n"
    );
    process.exit(1);
  }

  // ── Load CSV ─────────────────────────────────────────────────────────────
  const csvPath = config.csvPath ?? path.resolve(__dirname, "../rules_test.csv");
  console.log(`${dim}CSV          : ${csvPath}${reset}`);
  console.log(`${dim}Backend      : ${config.backendUrl}${reset}`);

  let allCases = loadTestCases(csvPath);
  console.log(`${dim}Test cases   : ${allCases.length} loaded from CSV${reset}`);

  // Optional: filter to specific IDs
  if (config.testIds && config.testIds.length > 0) {
    allCases = allCases.filter((tc) => config.testIds!.includes(tc.id));
    console.log(
      `${yellow}Filtered to ${allCases.length} test case(s): IDs ${config.testIds.join(", ")}${reset}`
    );
  }

  if (allCases.length === 0) {
    console.error("No test cases to run. Exiting.");
    process.exit(0);
  }

  console.log();
  console.log(
    `${bold}Running ${allCases.length} test case(s)…${reset}  ` +
      `${dim}(timeout: ${config.requestTimeoutMs}ms, delay: ${config.requestDelayMs}ms)${reset}`
  );
  console.log();

  // ── Runner ───────────────────────────────────────────────────────────────
  const startTime = Date.now();

  const rawResults = await runAllTestCases(
    allCases,
    {
      backendUrl: config.backendUrl,
      sessionCookie: config.sessionCookie,
      timeoutMs: config.requestTimeoutMs,
      delayMs: config.requestDelayMs,
    },
    (current, total, info) => {
      const icon = info.error ? yellow + "⚠" + reset : green + "✓" + reset;
      const dur = info.error ? ` [${info.error}]` : ` (${(info.durationMs / 1000).toFixed(1)}s)`;
      const gen = info.generated ? green + "✓" + reset : yellow + "✗" + reset;
      const tr = info.translated ? green + "✓" + reset : yellow + "✗" + reset;
      console.log(
        `  ${icon} [${current}/${total}] ${info.name}  ${dim}gen:${reset}${gen} ${dim}tr:${reset}${tr}${dim}${dur}${reset}`
      );
    }
  );

  const totalDurationMs = Date.now() - startTime;

  // ── Evaluate ─────────────────────────────────────────────────────────────
  const results: TestResult[] = [];
  for (const { testCase, prompt, response } of rawResults) {
    results.push(await evaluatePipeline(testCase, prompt, response));
  }

  // ── Report ───────────────────────────────────────────────────────────────
  const verbose = config.verbose !== false;
  if (verbose) {
    printDetailedReport(results);
  }

  const summary = buildSummary(results, totalDurationMs);
  printSummary(summary);

  // ── Write JSON output ────────────────────────────────────────────────────
  const outputPath = writeSummaryToFile(summary, config.outputJsonPath);
  console.log(`${dim}Results saved to: ${outputPath}${reset}`);
  console.log();

  // Exit with non-zero code if any test failed or errored
  const hasFailures = summary.failed > 0 || summary.errors > 0;
  process.exit(hasFailures ? 1 : 0);
}

main().catch((err) => {
  console.error("Unexpected error:", err);
  process.exit(2);
});
