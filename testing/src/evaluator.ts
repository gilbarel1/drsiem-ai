/**
 * evaluator.ts
 * ------------
 * Evaluates a collected system response against the expected test-case data
 * and returns structured evaluation results.
 *
 * Three checks are performed:
 *  1. validSplunkRuleReturned   – The response references / contains valid SPL.
 *  2. correctTechniquesIdentified – The response mentions all expected MITRE IDs.
 *  3. correctAgentsInvoked      – The expected subagents fired during the response.
 */

import type {
    CollectedResponse,
    EvalResult,
    TestCase,
    TestEvaluations,
    TestResult,
    TestStatus,
} from "./types";

// ---------------------------------------------------------------------------
// 1. SPL / Splunk rule validity check
// ---------------------------------------------------------------------------

/**
 * Patterns that strongly indicate the presence of valid Splunk SPL in a response.
 * The response either contains raw SPL or at least discusses SPL constructs.
 */
const SPL_KEYWORD_PATTERNS: RegExp[] = [
  /\|\s*tstats\b/i,        // | tstats
  /\|\s*stats\b/i,         // | stats
  /\|\s*eval\b/i,          // | eval
  /\|\s*search\b/i,        // | search
  /\|\s*lookup\b/i,        // | lookup
  /\|\s*rename\b/i,        // | rename
  /\|\s*where\b/i,         // | where
  /\|\s*rex\b/i,           // | rex
  /\|\s*eventstats\b/i,    // | eventstats
  /\|\s*appendpipe\b/i,    // | appendpipe
  /`security_content/i,    // Splunk security macros
  /datamodel=\w/i,         // datamodel= clause
  /EventCode\s*=/i,        // EventCode = 
  /sourcetype\s*=/i,       // sourcetype = 
  /index\s*=/i,            // index =
];

/**
 * Phrases used when the assistant discusses SPL validity (even without quoting the rule).
 */
const SPL_DISCUSSION_PATTERNS: RegExp[] = [
  /\bspl\b/i,
  /\bsplunk\b.*\b(rule|query|syntax|search|valid|correct|well.formed|formed)\b/i,
  /\b(rule|query|syntax)\b.*\bvalid(ated|ation)?\b/i,
  /\bsyntax\b.*\b(correct|valid|proper|looks?\s+good|appears?\s+(correct|valid))\b/i,
  /\bno\s+(syntax\s+)?(error|issue)/i,
  /\bwell.formed\b/i,
  /\bcorrectly\s+formed\b/i,
];

export function evalSplunkRule(
  response: CollectedResponse,
  tc: TestCase
): EvalResult {
  const text = response.responseText;

  if (response.error) {
    return {
      passed: false,
      reason: `Request failed: ${response.error}`,
    };
  }

  if (!text) {
    return {
      passed: false,
      reason: "Empty response received from the system.",
    };
  }

  const hasSPLConstructs = SPL_KEYWORD_PATTERNS.some((p) => p.test(text));
  const discussesSPL = SPL_DISCUSSION_PATTERNS.some((p) => p.test(text));

  if (hasSPLConstructs) {
    return {
      passed: true,
      reason: "Response contains SPL constructs (pipes/keywords).",
    };
  }

  if (discussesSPL) {
    return {
      passed: true,
      reason: "Response discusses SPL syntax or Splunk rule validity.",
    };
  }

  return {
    passed: false,
    reason:
      "Response does not appear to reference or validate any Splunk SPL constructs.",
    expected: ["One or more SPL keywords / validity statements"],
    actual: [`First 200 chars of response: "${text.slice(0, 200)}"`],
  };
}

// ---------------------------------------------------------------------------
// 2. MITRE technique identification check
// ---------------------------------------------------------------------------

/**
 * Extracts all technique IDs (T#### or T####.###) from a string.
 */
function extractTechniqueIds(text: string): string[] {
  const matches = text.match(/T\d{4}(?:\.\d{3})?/g) ?? [];
  // Normalise to uppercase, deduplicate
  return [...new Set(matches.map((t) => t.toUpperCase()))];
}

export function evalTechniquesIdentified(
  response: CollectedResponse,
  tc: TestCase
): EvalResult {
  if (response.error) {
    return {
      passed: false,
      reason: `Request failed: ${response.error}`,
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

  const hitRateNum = expectedNorm.length > 0 ? found.length / expectedNorm.length : 0;
  const fpRateNum = foundInText.length > 0 ? falsePositives.length / foundInText.length : 0;

  const metrics: Record<string, string> = {
    "Hit rate":
      `${(hitRateNum * 100).toFixed(1)}% (${found.length}/${expectedNorm.length})`,
    "False-positive rate":
      `${(fpRateNum * 100).toFixed(1)}% (${falsePositives.length}/${foundInText.length}${
        falsePositives.length > 0 ? ` – ${falsePositives.join(", ")}` : ""
      })`,
  };

  if (missing.length === 0) {
    return {
      passed: true,
      reason: `All expected technique ID(s) found in response.`,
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
    reason: `Missing technique ID(s) in response: ${missing.join(", ")}${partialMsg}`,
    expected: tc.techniques,
    actual: foundInText,
    metrics,
  };
}

// ---------------------------------------------------------------------------
// 3. Correct agents invoked check
// ---------------------------------------------------------------------------

/**
 * For prompts that ask to identify techniques AND validate SPL we expect at
 * minimum the TTP sub-agent to fire and at least one of the rule-related agents.
 *
 * This evaluation is intentionally permissive:
 *  – If ANY expected agent grouping fired → pass
 *  – If the orchestrator resolved the task without delegating → soft pass with note
 */

const TTP_AGENTS = ["ttpSubAgent", "ttp"];
const RULE_AGENTS = ["ruleGenSubAgent", "optimizerSubAgent", "ruleGen", "optimizer"];

function containsAny(invoked: string[], candidates: string[]): boolean {
  const lowerInvoked = invoked.map((a) => a.toLowerCase());
  return candidates.some((c) => lowerInvoked.includes(c.toLowerCase()));
}

export function evalAgentsInvoked(
  response: CollectedResponse,
  _tc: TestCase
): EvalResult {
  if (response.error) {
    return {
      passed: false,
      reason: `Request failed: ${response.error}`,
      expected: ["ttpSubAgent"],
      actual: response.agentsInvoked,
    };
  }

  const invoked = response.agentsInvoked;

  if (invoked.length === 0) {
    // The orchestrator may have answered without delegating to sub-agents
    // (e.g. the model recognised it could answer directly). This is a soft fail.
    return {
      passed: false,
      reason:
        "No sub-agents were detected in the response. The orchestrator may have answered directly without delegating.",
      expected: ["ttpSubAgent"],
      actual: [],
    };
  }

  const hasTTP = containsAny(invoked, TTP_AGENTS);
  const hasRule = containsAny(invoked, RULE_AGENTS);

  if (hasTTP && hasRule) {
    return {
      passed: true,
      reason: "Both a TTP agent and a rule-related agent were invoked.",
      expected: ["ttpSubAgent", "ruleGenSubAgent"],
      actual: invoked,
    };
  }

  if (hasTTP) {
    return {
      passed: true,
      reason:
        "TTP agent invoked for technique identification (rule agent not detected but TTP covers the core ask).",
      expected: ["ttpSubAgent"],
      actual: invoked,
    };
  }

  if (hasRule) {
    return {
      passed: true,
      reason:
        "Rule-related agent invoked for SPL validation (TTP agent not detected but rule validation covered).",
      expected: ["ruleGenSubAgent"],
      actual: invoked,
    };
  }

  return {
    passed: false,
    reason: `Unexpected agents invoked – none matched the expected TTP/rule groups.`,
    expected: ["ttpSubAgent", "ruleGenSubAgent"],
    actual: invoked,
  };
}

// ---------------------------------------------------------------------------
// Public API: evaluate one result
// ---------------------------------------------------------------------------

export function evaluateResponse(
  testCase: TestCase,
  prompt: string,
  response: CollectedResponse
): TestResult {
  const evaluations: TestEvaluations = {
    validSplunkRuleReturned: evalSplunkRule(response, testCase),
    correctTechniquesIdentified: evalTechniquesIdentified(response, testCase),
    correctAgentsInvoked: evalAgentsInvoked(response, testCase),
  };

  const allPassed = Object.values(evaluations).every((e) => e.passed);
  const hasError = Boolean(response.error);

  const status: TestStatus = hasError ? "error" : allPassed ? "pass" : "fail";

  return {
    testCase,
    prompt,
    response,
    evaluations,
    status,
  };
}
