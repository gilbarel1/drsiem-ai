/**
 * Optimizer agent test runner.
 *
 * Dataset : testing/optimization_dataset.xlsx
 * Inputs  : "Current YAML Rules" + "Duplicate YAML Rules" (the two SIGMA rules)
 *           "Current Rule" + "Duplicate Rule" (titles of those two rules)
 * Golden  : "Rule to keep" (title of the winning rule)
 * Eval    : extract the title from a `FINAL_DECISION: keep "<title>"` line in
 *           the orchestrator response. Literal compare (trim + case-insensitive)
 *           against the golden title.
 */

import path from "node:path";
import { config } from "../../shared/config";
import { parseXlsx } from "../../shared/dataset-loaders";
import {
  runAgent,
  type AgentCase,
} from "../../shared/agent-runner";
import type { EvalCheck } from "../../shared/types";

interface OptimizerRow {
  currentRule: string;
  duplicateRule: string;
  currentTitle: string;
  duplicateTitle: string;
  ruleToKeep: string;
}

const COL_CURRENT_YAML = "Current YAML Rules";
const COL_DUPLICATE_YAML = "Duplicate YAML Rule";
const COL_CURRENT_TITLE = "Current Rules";
const COL_DUPLICATE_TITLE = "Duplicate Rule";
const COL_KEEP = "Rule to keep";

function buildPrompt(row: OptimizerRow): string {
  return (
    `Compare the following two SIGMA detection rules using the optimizer ` +
    `subagent. Decide which single rule should be kept.\n\n` +
    `Rule A title: "${row.currentTitle}"\n` +
    "```yaml\n" +
    row.currentRule +
    "\n```\n\n" +
    `Rule B title: "${row.duplicateTitle}"\n` +
    "```yaml\n" +
    row.duplicateRule +
    "\n```\n\n" +
    `After your analysis, end your reply with EXACTLY one line of the ` +
    `following form (no surrounding code fences, nothing after it):\n` +
    `FINAL_DECISION: keep "<exact title of the rule to keep>"\n\n` +
    `The title MUST match either Rule A's title or Rule B's title verbatim.`
  );
}

/** Extracts the title from the LAST `FINAL_DECISION: keep "..."` line. */
function parseDecision(text: string): string | null {
  const re = /FINAL_DECISION:\s*keep\s*["“]([^"”]+)["”]/gi;
  let last: string | null = null;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    last = m[1];
  }
  return last ? last.trim() : null;
}

function literalMatch(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

export async function run(): Promise<number> {
  const datasetPath = path.resolve(process.cwd(), config.datasets.optimizer);

  return runAgent<OptimizerRow>({
    agent: "optimizer",
    datasetPath,
    async loadRows() {
      const rows = await parseXlsx(datasetPath);
      return rows.map((r) => ({
        currentRule: r[COL_CURRENT_YAML] ?? "",
        duplicateRule: r[COL_DUPLICATE_YAML] ?? "",
        currentTitle: r[COL_CURRENT_TITLE] ?? "",
        duplicateTitle: r[COL_DUPLICATE_TITLE] ?? "",
        ruleToKeep: r[COL_KEEP] ?? "",
      }));
    },
    toCase(row, i): AgentCase<OptimizerRow> | null {
      if (!row.currentRule || !row.duplicateRule || !row.ruleToKeep) {
        return null;
      }
      const label =
        `${row.currentTitle || "?"} vs ${row.duplicateTitle || "?"}`.slice(
          0,
          80
        );
      return {
        id: i + 1,
        label,
        row,
        prompt: buildPrompt(row),
        expected: row.ruleToKeep,
      };
    },
    async evaluate(tc, response) {
      const checks: EvalCheck[] = [];
      const decision = parseDecision(response.responseText);

      checks.push({
        label: "FINAL_DECISION line parsed",
        passed: decision !== null,
        reason:
          decision !== null
            ? `Parsed: "${decision}"`
            : "No `FINAL_DECISION: keep \"<title>\"` line found in response.",
      });

      if (decision === null) {
        return { checks, extracted: "" };
      }

      const matches = literalMatch(decision, tc.row.ruleToKeep);
      checks.push({
        label: "Decision matches golden 'Rule to keep'",
        passed: matches,
        reason: matches
          ? `Agent kept "${decision}" — matches golden.`
          : `Agent kept "${decision}" but golden is "${tc.row.ruleToKeep}".`,
        metrics: {
          "Agent kept": decision,
          Golden: tc.row.ruleToKeep,
        },
      });

      return { checks, extracted: decision };
    },
  });
}
