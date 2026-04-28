/**
 * evaluator.ts
 * ------------
 * Evaluates a PipelineResult (identify + generate + translate + local semantic
 * compare) against the expected test-case data and returns structured results.
 *
 * Five checks per case:
 *  1. correctTechniquesIdentified — identify response mentions expected MITRE IDs.
 *  2. correctAgentsInvoked        — ttpSubAgent fired during identify call.
 *  3. sigmaRuleGenerated          — ruleGenSubAgent fired + SIGMA rule extracted.
 *  4. splRuleTranslated           — translatorSubAgent fired + SPL extracted.
 *  5. semanticMatch               — translated SPL ≈ golden SPL (two-tier).
 */

import { compareSplRules } from "./similarity";
import type {
  CollectedResponse,
  EvalResult,
  PipelineResult,
  TestCase,
  TestEvaluations,
  TestResult,
  TestStatus,
} from "./types";

// ---------------------------------------------------------------------------
// Agent-name helpers
// ---------------------------------------------------------------------------

const TTP_AGENTS = ["ttpSubAgent", "ttp"];
const RULEGEN_AGENTS = ["ruleGenSubAgent", "ruleGen"];
const TRANSLATOR_AGENTS = ["translatorSubAgent", "translator"];

function containsAny(invoked: string[], candidates: string[]): boolean {
  const lower = invoked.map((a) => a.toLowerCase());
  return candidates.some((c) => lower.includes(c.toLowerCase()));
}

// ---------------------------------------------------------------------------
// 1. MITRE technique identification (identify call)
// ---------------------------------------------------------------------------

function extractTechniqueIds(text: string): string[] {
  const matches = text.match(/T\d{4}(?:\.\d{3})?/g) ?? [];
  return [...new Set(matches.map((t) => t.toUpperCase()))];
}

export function evalTechniquesIdentified(
  response: CollectedResponse,
  tc: TestCase
): EvalResult {
  if (response.error) {
    return {
      passed: false,
      reason: `Identify request failed: ${response.error}`,
      expected: tc.techniques,
    };
  }

  if (tc.techniques.length === 0) {
    return {
      passed: true,
      reason: "No expected techniques specified for this test case (skipped).",
    };
  }

  const text = response.responseText.toUpperCase();
  const foundInText = extractTechniqueIds(text);
  const expectedNorm = tc.techniques.map((t) => t.toUpperCase());
  const expectedSet = new Set(expectedNorm);
  const missing = expectedNorm.filter((t) => !text.includes(t));
  const found = expectedNorm.filter((t) => text.includes(t));
  const falsePositives = foundInText.filter((t) => !expectedSet.has(t));

  const hitRate = expectedNorm.length > 0 ? found.length / expectedNorm.length : 0;
  const fpRate =
    foundInText.length > 0 ? falsePositives.length / foundInText.length : 0;

  const metrics: Record<string, string> = {
    "Hit rate": `${(hitRate * 100).toFixed(1)}% (${found.length}/${expectedNorm.length})`,
    "False-positive rate": `${(fpRate * 100).toFixed(1)}% (${falsePositives.length}/${foundInText.length}${
      falsePositives.length > 0 ? ` – ${falsePositives.join(", ")}` : ""
    })`,
  };

  if (missing.length === 0) {
    return {
      passed: true,
      reason: "All expected technique ID(s) found in response.",
      expected: tc.techniques,
      actual: foundInText,
      metrics,
    };
  }

  const partialMsg =
    found.length > 0
      ? ` (${found.length}/${expectedNorm.length} found: ${found.join(", ")})`
      : "";

  return {
    passed: false,
    reason: `Missing technique ID(s): ${missing.join(", ")}${partialMsg}`,
    expected: tc.techniques,
    actual: foundInText,
    metrics,
  };
}

// ---------------------------------------------------------------------------
// 2. TTP subagent invoked during identify
// ---------------------------------------------------------------------------

export function evalAgentsInvoked(response: CollectedResponse): EvalResult {
  if (response.error) {
    return {
      passed: false,
      reason: `Identify request failed: ${response.error}`,
      expected: TTP_AGENTS,
      actual: response.agentsInvoked,
    };
  }
  if (response.agentsInvoked.length === 0) {
    return {
      passed: false,
      reason:
        "No sub-agents detected on identify call — orchestrator answered directly without delegating.",
      expected: TTP_AGENTS,
      actual: [],
    };
  }
  if (containsAny(response.agentsInvoked, TTP_AGENTS)) {
    return {
      passed: true,
      reason: "TTP subagent fired during identify call.",
      expected: TTP_AGENTS,
      actual: response.agentsInvoked,
    };
  }
  return {
    passed: false,
    reason: "TTP subagent not detected on identify call.",
    expected: TTP_AGENTS,
    actual: response.agentsInvoked,
  };
}

// ---------------------------------------------------------------------------
// 3. SIGMA rule generated (step 1)
// ---------------------------------------------------------------------------

export function evalSigmaRuleGenerated(result: PipelineResult): EvalResult {
  const g = result.generate;
  if (g.error) {
    return {
      passed: false,
      reason: `Generate request failed: ${g.error}`,
      expected: RULEGEN_AGENTS,
      actual: g.agentsInvoked,
    };
  }
  const agentFired = containsAny(g.agentsInvoked, RULEGEN_AGENTS);
  const hasRule = Boolean(g.sigmaRule);

  if (agentFired && hasRule) {
    return {
      passed: true,
      reason: `ruleGen subagent fired and produced a SIGMA rule (${g.sigmaRule.length} chars).`,
      expected: RULEGEN_AGENTS,
      actual: g.agentsInvoked,
    };
  }
  const reasons: string[] = [];
  if (!agentFired) reasons.push("ruleGen subagent did not fire");
  if (!hasRule) reasons.push("no ```yaml SIGMA rule extractable from response");
  return {
    passed: false,
    reason: reasons.join("; "),
    expected: RULEGEN_AGENTS,
    actual: g.agentsInvoked,
  };
}

// ---------------------------------------------------------------------------
// 4. SPL rule translated (step 2)
// ---------------------------------------------------------------------------

export function evalSplRuleTranslated(result: PipelineResult): EvalResult {
  const t = result.translate;
  if (t.error) {
    return {
      passed: false,
      reason: `Translate step failed: ${t.error}`,
      expected: TRANSLATOR_AGENTS,
      actual: t.agentsInvoked,
    };
  }
  const agentFired = containsAny(t.agentsInvoked, TRANSLATOR_AGENTS);
  const hasSpl = Boolean(t.splRule);

  if (agentFired && hasSpl) {
    return {
      passed: true,
      reason: `translator subagent fired and produced SPL (${t.splRule.length} chars).`,
      expected: TRANSLATOR_AGENTS,
      actual: t.agentsInvoked,
    };
  }
  const reasons: string[] = [];
  if (!agentFired) reasons.push("translator subagent did not fire");
  if (!hasSpl) reasons.push("no ```spl block extractable from response");
  return {
    passed: false,
    reason: reasons.join("; "),
    expected: TRANSLATOR_AGENTS,
    actual: t.agentsInvoked,
  };
}

// ---------------------------------------------------------------------------
// 5. Semantic similarity (step 3) — two-tier check
// ---------------------------------------------------------------------------

export async function evalSemanticSimilarity(
  result: PipelineResult,
  tc: TestCase
): Promise<EvalResult> {
  const translated = result.translate.splRule;
  if (!translated) {
    return {
      passed: false,
      reason: "Skipped — no translated SPL available from step 2.",
    };
  }

  const sim = await compareSplRules(translated, tc.rule);

  const metrics: Record<string, string> = {
    Cosine: sim.cosine.toFixed(4),
  };
  if (sim.judge) {
    metrics["Judge verdict"] = sim.judge.verdict;
    if (sim.judge.reason) metrics["Judge reason"] = sim.judge.reason;
  }

  return {
    passed: sim.passed,
    reason: sim.reason,
    metrics,
  };
}

// ---------------------------------------------------------------------------
// Public API — evaluate one pipeline result
// ---------------------------------------------------------------------------

export async function evaluatePipeline(
  testCase: TestCase,
  prompt: string,
  result: PipelineResult
): Promise<TestResult> {
  const evaluations: TestEvaluations = {
    correctTechniquesIdentified: evalTechniquesIdentified(
      result.identify,
      testCase
    ),
    correctAgentsInvoked: evalAgentsInvoked(result.identify),
    sigmaRuleGenerated: evalSigmaRuleGenerated(result),
    splRuleTranslated: evalSplRuleTranslated(result),
    semanticMatch: await evalSemanticSimilarity(result, testCase),
  };

  // semanticMatch is informational — it surfaces cosine + judge verdict but
  // does NOT contribute to the overall pass/fail status. Pass/fail is decided
  // solely by the identify, generate, and translate steps.
  const gatingKeys: Array<keyof TestEvaluations> = [
    "correctTechniquesIdentified",
    "correctAgentsInvoked",
    "sigmaRuleGenerated",
    "splRuleTranslated",
  ];
  const allPassed = gatingKeys.every((k) => evaluations[k].passed);
  const hasError = Boolean(
    result.identify.error ?? result.generate.error ?? result.translate.error
  );

  const status: TestStatus = hasError ? "error" : allPassed ? "pass" : "fail";

  return {
    testCase,
    prompt,
    response: result,
    evaluations,
    status,
  };
}
