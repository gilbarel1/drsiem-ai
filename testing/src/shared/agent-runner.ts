/**
 * agent-runner.ts
 * ---------------
 * Generic per-agent execution loop shared by all five agent runners.
 * Handles: row filtering (TEST_IDS / limit), pooled execution, console
 * progress reporting, summary computation, and JSON output.
 */

import path from "node:path";
import { config, resolveLimit } from "./config";
import { sendChatRequest } from "./orchestrator-client";
import { runPool } from "./pool";
import {
  buildSummary,
  printDetailedReport,
  printSummary,
  writeSummaryToFile,
} from "./reporter";
import type { AgentKey, EvalCheck, TestResult, TestStatus } from "./types";

const isTTY = process.stdout.isTTY ?? false;
const dim = isTTY ? "\x1b[2m" : "";
const green = isTTY ? "\x1b[32m" : "";
const red = isTTY ? "\x1b[31m" : "";
const yellow = isTTY ? "\x1b[33m" : "";
const bold = isTTY ? "\x1b[1m" : "";
const reset = isTTY ? "\x1b[0m" : "";

export interface AgentCase<TRow> {
  id: number;
  label: string;
  row: TRow;
  prompt: string;
  expected?: string;
}

export interface AgentRunnerSpec<TRow> {
  agent: AgentKey;
  datasetPath: string;
  loadRows: () => TRow[];
  /** Build the per-row test case (prompt + label + expected). Returns null to skip. */
  toCase: (row: TRow, index: number) => AgentCase<TRow> | null;
  /**
   * Given the case and the orchestrator's response, produce the final TestResult.
   * Status (pass/fail/error) is decided by the caller based on `checks` and HTTP error.
   */
  evaluate: (
    test: AgentCase<TRow>,
    response: Awaited<ReturnType<typeof sendChatRequest>>
  ) => Promise<{
    checks: EvalCheck[];
    extracted?: string;
  }>;
}

function deriveStatus(checks: EvalCheck[], requestError?: string): TestStatus {
  if (requestError) return "error";
  return checks.every((c) => c.passed) ? "pass" : "fail";
}

export async function runAgent<TRow>(spec: AgentRunnerSpec<TRow>): Promise<number> {
  console.log();
  console.log(`${bold}DrSIEM-AI test harness — ${spec.agent}${reset}`);
  console.log(`${dim}Dataset      : ${spec.datasetPath}${reset}`);
  console.log(`${dim}Backend      : ${config.backendUrl}${reset}`);
  console.log(`${dim}Concurrency  : ${config.concurrency}${reset}`);

  if (!config.openrouterApiKey) {
    console.warn(
      `${yellow}WARNING: OPENROUTER_API_KEY is not set. ` +
        `Similarity checks (translator, cti) will fail.${reset}`
    );
  }

  // 1. Load + map rows ──────────────────────────────────────────────────────
  let rows: TRow[];
  try {
    rows = spec.loadRows();
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error(`${red}Failed to load dataset: ${msg}${reset}`);
    return 2;
  }

  const allCases: AgentCase<TRow>[] = [];
  rows.forEach((row, i) => {
    const tc = spec.toCase(row, i);
    if (tc) allCases.push(tc);
  });

  // 2. Filter by TEST_IDS or TEST_LIMIT ─────────────────────────────────────
  let cases = allCases;
  if (config.testIds && config.testIds.length > 0) {
    const set = new Set(config.testIds);
    cases = cases.filter((c) => set.has(c.id));
    console.log(
      `${yellow}Filtered to ${cases.length} test case(s): IDs ${config.testIds.join(", ")}${reset}`
    );
  } else {
    const limit = resolveLimit(spec.agent);
    if (limit !== undefined && cases.length > limit) {
      cases = cases.slice(0, limit);
      console.log(
        `${yellow}Limited to first ${limit} case(s) ` +
          `(set TEST_IDS or TEST_LIMIT to override).${reset}`
      );
    }
  }

  console.log(`${dim}Test cases   : ${cases.length} (of ${allCases.length} in dataset)${reset}`);

  if (cases.length === 0) {
    console.log("No test cases to run. Exiting.");
    return 0;
  }

  // 3. Pool execution ───────────────────────────────────────────────────────
  console.log();
  console.log(`${bold}Running ${cases.length} test case(s)…${reset}`);
  console.log();

  const startedAt = Date.now();

  const results = await runPool<AgentCase<TRow>, TestResult>(
    cases,
    async (tc) => {
      const response = await sendChatRequest(tc.prompt);
      let checks: EvalCheck[] = [];
      let extracted: string | undefined;

      if (response.error) {
        checks = [
          {
            label: "Orchestrator request",
            passed: false,
            reason: response.error,
          },
        ];
      } else {
        try {
          const ev = await spec.evaluate(tc, response);
          checks = ev.checks;
          extracted = ev.extracted;
        } catch (e) {
          const msg = e instanceof Error ? e.message : String(e);
          checks = [
            {
              label: "Evaluator",
              passed: false,
              reason: `Evaluator threw: ${msg}`,
            },
          ];
        }
      }

      const status = deriveStatus(checks, response.error);

      const result: TestResult = {
        id: tc.id,
        label: tc.label,
        prompt: tc.prompt,
        response,
        extracted,
        expected: tc.expected,
        checks,
        status,
      };
      return result;
    },
    config.concurrency,
    (p) => {
      const r = p.result;
      const icon =
        r.status === "pass"
          ? `${green}✓${reset}`
          : r.status === "error"
          ? `${yellow}⚠${reset}`
          : `${red}✗${reset}`;
      const tag =
        r.status === "pass"
          ? `${green}PASS${reset}`
          : r.status === "error"
          ? `${yellow}ERROR${reset}`
          : `${red}FAIL${reset}`;
      const errSuffix = r.response.error ? ` [${r.response.error}]` : "";
      console.log(
        `  ${icon} [${p.index + 1}/${p.total}] #${r.id} ${r.label}  ${tag}  ` +
          `${dim}(${(p.durationMs / 1000).toFixed(1)}s)${errSuffix}${reset}`
      );
    }
  );

  const finishedAt = Date.now();

  // 4. Report ───────────────────────────────────────────────────────────────
  if (config.verbose) {
    printDetailedReport(results);
  }

  const summary = buildSummary(
    spec.agent,
    results,
    startedAt,
    finishedAt,
    config.concurrency,
    {
      dataset: spec.datasetPath,
      backendUrl: config.backendUrl,
      testIds: config.testIds,
      testLimit: config.testLimit,
      effectiveLimit: resolveLimit(spec.agent),
      similarityMinCosine: config.similarityMinCosine,
      similarityJudgeModel: config.similarityJudgeModel,
      similarityAcceptPartial: config.similarityAcceptPartial,
    }
  );

  printSummary(summary);

  const resultsDir = path.resolve(process.cwd(), "results");
  const outPath = writeSummaryToFile(summary, resultsDir);
  console.log(`${dim}Results written to: ${outPath}${reset}`);
  console.log();

  return summary.failed > 0 || summary.errors > 0 ? 1 : 0;
}
