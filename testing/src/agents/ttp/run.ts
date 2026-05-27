/**
 * TTP agent test runner.
 *
 * Dataset : testing/rules_test.csv
 * Inputs  : "detection_name" + "rule" columns
 * Golden  : "techniques" column (Python-list-style string)
 * Eval    : regex-extract MITRE technique IDs (T1234[.567]) from the response;
 *           pass iff every expected technique appears in the detected set
 *           (subset rule — current behavior). FP rate is reported but not
 *           a gating factor.
 */

import path from "node:path";
import { config } from "../../shared/config";
import { parseCsv, parsePythonList } from "../../shared/dataset-loaders";
import {
  runAgent,
  type AgentCase,
} from "../../shared/agent-runner";
import type { EvalCheck } from "../../shared/types";

interface TtpRow {
  detectionName: string;
  rule: string;
  expected: string[];
  dataSources: string[];
}

function buildPrompt(row: TtpRow): string {
  const techHint = ""; // No hint — we want the agent to identify, not match given IDs.
  const dsLine =
    row.dataSources.length > 0
      ? `\nData source(s): ${row.dataSources.join(", ")}`
      : "";
  return (
    `Analyze this Splunk detection rule named "${row.detectionName}".\n\n` +
    `Rule:\n\`\`\`spl\n${row.rule}\n\`\`\`` +
    `${dsLine}${techHint}\n\n` +
    `Please identify the MITRE ATT&CK technique(s) this rule detects. ` +
    `Delegate to the TTP subagent. Return the technique IDs in your reply ` +
    `(e.g. T1003, T1059.001).`
  );
}

function extractTechniqueIds(text: string): string[] {
  const matches = text.toUpperCase().match(/T\d{4}(?:\.\d{3})?/g) ?? [];
  return [...new Set(matches)];
}

export async function run(): Promise<number> {
  const datasetPath = path.resolve(process.cwd(), config.datasets.rules);

  return runAgent<TtpRow>({
    agent: "ttp",
    datasetPath,
    loadRows() {
      const rows = parseCsv(datasetPath);
      return rows.map((r) => ({
        detectionName: r["detection_name"] ?? "",
        rule: r["rule"] ?? "",
        expected: parsePythonList(r["techniques"] ?? ""),
        dataSources: parsePythonList(r["data_source"] ?? ""),
      }));
    },
    toCase(row, i): AgentCase<TtpRow> | null {
      if (!row.rule || row.expected.length === 0) return null;
      return {
        id: i + 1,
        label: row.detectionName || `row ${i + 1}`,
        row,
        prompt: buildPrompt(row),
        expected: row.expected.join(", "),
      };
    },
    async evaluate(tc, response) {
      const checks: EvalCheck[] = [];

      const detected = extractTechniqueIds(response.responseText);
      const expected = tc.row.expected.map((t) => t.toUpperCase());
      const expectedSet = new Set(expected);
      const detectedSet = new Set(detected);

      const found = expected.filter((t) => detectedSet.has(t));
      const missing = expected.filter((t) => !detectedSet.has(t));
      const extras = detected.filter((t) => !expectedSet.has(t));

      const hitRate =
        expected.length > 0 ? (found.length / expected.length) * 100 : 0;
      const fpRate =
        detected.length > 0 ? (extras.length / detected.length) * 100 : 0;

      const passed = missing.length === 0;
      checks.push({
        label: "Expected techniques ⊆ detected",
        passed,
        reason: passed
          ? `All ${expected.length} expected technique(s) found.`
          : `Missing ${missing.length} technique(s): ${missing.join(", ")}.`,
        metrics: {
          Expected: expected.join(", ") || "(none)",
          Detected: detected.join(", ") || "(none)",
          "Hit rate": `${hitRate.toFixed(1)}% (${found.length}/${expected.length})`,
          "FP rate": `${fpRate.toFixed(1)}% (${extras.length}/${detected.length})`,
          Extras: extras.join(", ") || "(none)",
        },
      });

      return { checks, extracted: detected.join(", ") };
    },
  });
}
