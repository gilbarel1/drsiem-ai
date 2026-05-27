/**
 * CTI agent test runner.
 *
 * Dataset : testing/cti_rules_dataset.jsonl
 * Input   : "text" field (raw CTI report)
 * Golden  : "rule" field (SIGMA YAML)
 * Eval    : extract ```yaml fence from orchestrator response; compare to golden
 *           via shared two-tier similarity (cosine + LLM judge), SIGMA domain.
 *
 * Default scope: first 10 rows when neither TEST_IDS nor TEST_LIMIT is set.
 */

import path from "node:path";
import { config } from "../../shared/config";
import { extractCodeFence } from "../../shared/code-fence";
import { parseJsonl } from "../../shared/dataset-loaders";
import { compareRules } from "../../shared/similarity";
import {
  runAgent,
  type AgentCase,
} from "../../shared/agent-runner";
import type { EvalCheck } from "../../shared/types";

interface CtiRow {
  text: string;
  goldenSigma: string;
  url?: string;
}

function buildPrompt(reportText: string): string {
  return (
    "Generate a SIGMA detection rule from the following Cyber Threat " +
    "Intelligence (CTI) report. Delegate to the CTI subagent. Return the " +
    "resulting rule inside a ```yaml fenced code block. Do not summarise " +
    "or truncate the rule.\n\n" +
    "--- CTI REPORT ---\n" +
    reportText
  );
}

export async function run(): Promise<number> {
  const datasetPath = path.resolve(process.cwd(), config.datasets.cti);

  return runAgent<CtiRow>({
    agent: "cti",
    datasetPath,
    loadRows() {
      // No maxRows cap here — agent-runner handles slicing after toCase.
      // (Caps applied at load level if needed in future for huge files.)
      const rows = parseJsonl(datasetPath);
      return rows.map((r) => ({
        text: (r["text"] as string) ?? "",
        goldenSigma: (r["rule"] as string) ?? "",
        url: (r["url"] as string) ?? undefined,
      }));
    },
    toCase(row, i): AgentCase<CtiRow> | null {
      if (!row.text || !row.goldenSigma) return null;
      const titleMatch = row.goldenSigma.match(/^title:\s*(.+)$/im);
      const label =
        titleMatch?.[1]?.trim().slice(0, 80) ??
        row.url?.slice(0, 80) ??
        `row ${i + 1}`;
      return {
        id: i + 1,
        label,
        row,
        prompt: buildPrompt(row.text),
        expected: row.goldenSigma,
      };
    },
    async evaluate(tc, response) {
      const checks: EvalCheck[] = [];
      const generated = extractCodeFence(response.responseText, [
        "yaml",
        "sigma",
      ]);

      checks.push({
        label: "SIGMA block extracted",
        passed: Boolean(generated),
        reason: generated
          ? "Found ```yaml block (" + generated.length + " chars)."
          : "No ```yaml block found in orchestrator response.",
      });

      if (!generated) {
        return { checks, extracted: "" };
      }

      // CTI rules are generated from free-form reports — cosine on raw YAML
      // is a noisy gate. Lean on the LLM judge: if embeddings fail or cosine
      // is below threshold, still run the judge for an authoritative verdict.
      const sim = await compareRules(generated, tc.row.goldenSigma, "sigma", {
        leanOnJudge: true,
      });

      // The judge is informational for CTI: a divergent verdict produces a
      // warning (⚠) but does NOT fail the case. The only hard-fail condition
      // is "no SIGMA extracted" (checked above).
      const metrics: Record<string, string> = {
        Cosine: sim.cosine > 0 ? sim.cosine.toFixed(4) : "N/A",
      };
      if (sim.judge) {
        metrics["Judge verdict"] = sim.judge.verdict;
        if (sim.judge.reason) metrics["Judge reason"] = sim.judge.reason;
        if (sim.judge.tip) metrics["Improvement tip"] = sim.judge.tip;
      }

      const judgeAgrees = sim.judge?.verdict === "equivalent";
      checks.push({
        label: "Semantic equivalence vs golden SIGMA (informational)",
        passed: true, // never fails the test
        severity: judgeAgrees ? undefined : "warn",
        reason: judgeAgrees
          ? sim.reason
          : sim.reason +
            (sim.judge?.tip ? ` — Tip: ${sim.judge.tip}` : ""),
        metrics,
      });

      return { checks, extracted: generated };
    },
  });
}
