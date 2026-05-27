/**
 * RuleGen agent test runner.
 *
 * Dataset : testing/rules_test.csv
 * Input   : "technique_name" column
 * Golden  : none
 * Eval    : the RuleGen subagent validates internally; the harness passes the
 *           case iff the orchestrator returns a non-empty ```yaml block.
 */

import path from "node:path";
import { config } from "../../shared/config";
import { extractCodeFence } from "../../shared/code-fence";
import { parseCsv, parsePythonList } from "../../shared/dataset-loaders";
import {
  runAgent,
  type AgentCase,
} from "../../shared/agent-runner";
import type { EvalCheck } from "../../shared/types";

interface RuleGenRow {
  techniqueName: string;
  techniques: string[];
}

function buildPrompt(row: RuleGenRow): string {
  const idHint =
    row.techniques.length > 0
      ? ` (MITRE IDs: ${row.techniques.join(", ")})`
      : "";
  return (
    `Generate a SIGMA detection rule for the following attack technique: ` +
    `"${row.techniqueName}"${idHint}.\n\n` +
    "Delegate to the ruleGen subagent. Return the complete SIGMA rule " +
    "inside a ```yaml fenced code block. Do not summarise or truncate " +
    "the rule."
  );
}

export async function run(): Promise<number> {
  const datasetPath = path.resolve(process.cwd(), config.datasets.rules);

  return runAgent<RuleGenRow>({
    agent: "rule-gen",
    datasetPath,
    loadRows() {
      const rows = parseCsv(datasetPath);
      return rows.map((r) => ({
        techniqueName: r["technique_name"] ?? "",
        techniques: parsePythonList(r["techniques"] ?? ""),
      }));
    },
    toCase(row, i): AgentCase<RuleGenRow> | null {
      if (!row.techniqueName) return null;
      return {
        id: i + 1,
        label: row.techniqueName.slice(0, 80),
        row,
        prompt: buildPrompt(row),
      };
    },
    async evaluate(_tc, response) {
      const checks: EvalCheck[] = [];
      const generated = extractCodeFence(response.responseText, [
        "yaml",
        "sigma",
      ]);
      const passed = Boolean(generated);
      checks.push({
        label: "Valid SIGMA rule returned",
        passed,
        reason: passed
          ? "Found ```yaml block (" + generated.length + " chars). Trusting RuleGen's internal validator."
          : "No ```yaml block found in orchestrator response.",
      });
      return { checks, extracted: generated };
    },
  });
}
