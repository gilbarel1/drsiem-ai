/**
 * Translator agent test runner.
 *
 * Dataset : testing/sigma_to_splunk_dataset.xlsx
 * Input   : "Sigma Rule" column
 * Golden  : "Equivalent Splunk Rule" column
 * Eval    : extract ```spl fence from orchestrator response; compare to golden
 *           via shared two-tier similarity (cosine + LLM judge), SPL domain.
 */

import path from "node:path";
import { config } from "../../shared/config";
import { extractCodeFence } from "../../shared/code-fence";
import { parseXlsx } from "../../shared/dataset-loaders";
import { compareRules } from "../../shared/similarity";
import {
  runAgent,
  type AgentCase,
} from "../../shared/agent-runner";
import type { EvalCheck } from "../../shared/types";

interface TranslatorRow {
  sigma: string;
  goldenSpl: string;
}

const SIGMA_COL = "Sigma Rule";
const SPL_COL = "Equivalent Splunk Rule";

function buildPrompt(sigma: string): string {
  return (
    "Translate the following SIGMA detection rule into Splunk SPL. " +
    "Delegate to the translator subagent. Return the translated query " +
    "inside a ```spl fenced code block. Do not omit any part of the rule.\n\n" +
    "```yaml\n" +
    sigma +
    "\n```"
  );
}

export async function run(): Promise<number> {
  const datasetPath = path.resolve(process.cwd(), config.datasets.translator);

  return runAgent<TranslatorRow>({
    agent: "translator",
    datasetPath,
    async loadRows() {
      const rows = await parseXlsx(datasetPath);
      return rows.map((r) => ({
        sigma: r[SIGMA_COL] ?? "",
        goldenSpl: r[SPL_COL] ?? "",
      }));
    },
    toCase(row, i): AgentCase<TranslatorRow> | null {
      if (!row.sigma || !row.goldenSpl) return null;
      const firstLine = row.sigma.split("\n")[0]?.replace(/^title:\s*/i, "") ?? "";
      const label = firstLine ? firstLine.slice(0, 80) : `row ${i + 1}`;
      return {
        id: i + 1,
        label,
        row,
        prompt: buildPrompt(row.sigma),
        expected: row.goldenSpl,
      };
    },
    async evaluate(tc, response) {
      const checks: EvalCheck[] = [];
      const translated = extractCodeFence(response.responseText, [
        "spl",
        "splunk",
      ]);

      checks.push({
        label: "SPL block extracted",
        passed: Boolean(translated),
        reason: translated
          ? "Found ```spl block (" + translated.length + " chars)."
          : "No ```spl block found in orchestrator response.",
      });

      if (!translated) {
        return { checks, extracted: "" };
      }

      const sim = await compareRules(translated, tc.row.goldenSpl, "spl");
      const metrics: Record<string, string> = {
        Cosine: sim.cosine.toFixed(4),
      };
      if (sim.judge) {
        metrics["Judge verdict"] = sim.judge.verdict;
        if (sim.judge.reason) metrics["Judge reason"] = sim.judge.reason;
      }
      checks.push({
        label: "Semantic equivalence vs golden SPL",
        passed: sim.passed,
        reason: sim.reason,
        metrics,
      });

      return { checks, extracted: translated };
    },
  });
}
