/**
 * similarity.ts
 * -------------
 * Two-tier semantic similarity check between two rule strings.
 *
 *   Tier 1 — OpenRouter embeddings + cosine similarity (cheap gate).
 *   Tier 2 — LLM judge that decides whether two rules detect the same
 *            condition on the same data sources.
 *
 * Supports two domains:
 *   - "spl"   — comparing Splunk SPL detections
 *   - "sigma" — comparing SIGMA YAML detections
 */

import { config } from "./config";

export type SimilarityDomain = "spl" | "sigma";

export interface JudgeVerdict {
  verdict: "equivalent" | "partial" | "different";
  reason: string;
  /**
   * When the verdict is "partial" or "different", a one-sentence suggestion on
   * how the generating agent could improve to match the golden rule. Empty
   * string when the verdict is "equivalent".
   */
  tip?: string;
}

export interface SimilarityResult {
  cosine: number;
  judge?: JudgeVerdict;
  passed: boolean;
  reason: string;
}

export interface CompareOptions {
  /**
   * If true, the LLM judge is authoritative:
   *   - if the embeddings call fails, skip cosine and run the judge anyway;
   *   - if cosine is below threshold, still run the judge (no fast-fail).
   * Useful when the candidate corpus is highly variable (e.g. CTI rules
   * generated from free-form reports) so cosine is an unreliable gate.
   * Default: false — strict two-tier behaviour.
   */
  leanOnJudge?: boolean;
}

// ---------------------------------------------------------------------------
// Tier 1 — embeddings + cosine
// ---------------------------------------------------------------------------

async function getEmbeddings(texts: string[]): Promise<number[][]> {
  const response = await fetch("https://openrouter.ai/api/v1/embeddings", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.openrouterApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "openai/text-embedding-3-small",
      input: texts,
    }),
  });

  if (!response.ok) {
    throw new Error(
      `Embeddings API error: ${response.status} ${response.statusText}`
    );
  }

  const data = (await response.json()) as {
    data: Array<{ embedding: number[]; index: number }>;
  };
  return data.data.sort((a, b) => a.index - b.index).map((d) => d.embedding);
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  return denom === 0 ? 0 : dot / denom;
}

// ---------------------------------------------------------------------------
// Tier 2 — LLM judge
// ---------------------------------------------------------------------------

function judgeSystemPrompt(domain: SimilarityDomain): string {
  const intro =
    domain === "spl"
      ? "You are a cybersecurity expert comparing two Splunk SPL detection rules. " +
        "Your job is to decide whether they would fire on the SAME real-world " +
        "events in production — NOT whether they are syntactically identical."
      : "You are a cybersecurity expert comparing two SIGMA detection rules. " +
        "Your job is to decide whether they would fire on the SAME real-world " +
        "events in production — NOT whether they are syntactically identical.";

  const focus =
    domain === "spl"
      ? "Focus on: (1) data sources / indexes / sourcetypes; " +
        "(2) the core event filters and field predicates; " +
        "(3) aggregation logic and thresholds; (4) overall detection intent."
      : "Focus on: (1) logsource (product/category/service); " +
        "(2) the core detection selections (key field predicates and values); " +
        "(3) the condition expression and any timeframe/count thresholds; " +
        "(4) overall detection intent.";

  const equivalences =
    "TREAT THE FOLLOWING AS COSMETIC — they do NOT downgrade the verdict:\n" +
    "  - field aliases, reordered clauses, whitespace, comments, key ordering,\n" +
    "    title/id/description/author/references differences.\n" +
    "  - equivalent SPL/Sigma idioms (e.g. `stats count` vs `eventstats`,\n" +
    "    `IN(a,b)` vs `=a OR =b`, `where x>5` vs `| search x>5`).\n" +
    "  - Boolean-algebra rewrites that match the same events:\n" +
    "      `NOT A AND NOT B`  ≡  `NOT (A OR B)`     (De Morgan)\n" +
    "      `(A OR B) AND C`   ≡  `(A AND C) OR (B AND C)`\n" +
    "    If the candidate's exclusion/inclusion set covers the same events\n" +
    "    as the golden's, the verdict is `equivalent` even if the operators\n" +
    "    or grouping differ.\n" +
    "  - extra exclusions that filter out NOISE the golden also wouldn't care\n" +
    "    about, and extra inclusions that the golden would also match.\n" +
    "  - small differences in noise-reducing predicates (e.g. one rule excludes\n" +
    "    a single common-FP path the other doesn't) when the detection target\n" +
    "    is clearly the same.\n\n" +
    "DOWNGRADE TO `partial` ONLY when the candidate would clearly miss or\n" +
    "extra-fire on a meaningful CLASS of events the golden handles (e.g.\n" +
    "missing a key data source, a fundamentally different threshold,\n" +
    "an event filter that excludes the main attack scenario, a different\n" +
    "MITRE technique).\n\n" +
    "DOWNGRADE TO `different` ONLY when the rules target distinct attacks or\n" +
    "depend on incompatible data sources.\n\n" +
    "When in doubt between `equivalent` and `partial`, choose `equivalent`.";

  return (
    intro +
    " " +
    focus +
    "\n\n" +
    equivalences +
    "\n\nRespond with EXACTLY one line of JSON (no code fences, no prose): " +
    '{ "verdict": "equivalent" | "partial" | "different", "reason": "one short sentence", "tip": "one short sentence" }\n' +
    '- "tip" is REQUIRED when verdict is "partial" or "different": one concrete, actionable sentence telling the agent that produced the candidate what to do differently next time so the rule would match the golden. Use an empty string when verdict is "equivalent".'
  );
}

function extractJsonVerdict(text: string): JudgeVerdict {
  const jsonMatch = text.match(/\{[\s\S]*?"verdict"[\s\S]*?\}/);
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[0]) as JudgeVerdict;
      if (
        parsed.verdict === "equivalent" ||
        parsed.verdict === "partial" ||
        parsed.verdict === "different"
      ) {
        return {
          verdict: parsed.verdict,
          reason: parsed.reason ?? "",
          tip: parsed.tip ?? "",
        };
      }
    } catch {
      // fall through
    }
  }
  return {
    verdict: "different",
    reason: `Judge returned unparseable output: ${text.slice(0, 200)}`,
    tip: "",
  };
}

async function judgeEquivalence(
  candidate: string,
  golden: string,
  domain: SimilarityDomain
): Promise<JudgeVerdict> {
  const label = domain === "spl" ? "SPL" : "SIGMA";
  const response = await fetch(
    "https://openrouter.ai/api/v1/chat/completions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.openrouterApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: config.similarityJudgeModel,
        messages: [
          { role: "system", content: judgeSystemPrompt(domain) },
          {
            role: "user",
            content:
              `--- Candidate ${label} ---\n` +
              candidate +
              `\n\n--- Golden ${label} ---\n` +
              golden,
          },
        ],
        temperature: 0,
      }),
    }
  );

  if (!response.ok) {
    throw new Error(
      `Judge API error: ${response.status} ${response.statusText}`
    );
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data.choices?.[0]?.message?.content ?? "";
  return extractJsonVerdict(text);
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export async function compareRules(
  candidate: string,
  golden: string,
  domain: SimilarityDomain,
  opts: CompareOptions = {}
): Promise<SimilarityResult> {
  if (!candidate || !golden) {
    return {
      cosine: 0,
      passed: false,
      reason: !candidate ? "Candidate rule is empty" : "Golden rule is empty",
    };
  }

  let cosine = 0;
  let embeddingError: string | undefined;
  try {
    const [vecA, vecB] = await getEmbeddings([candidate, golden]);
    if (vecA && vecB) cosine = cosineSimilarity(vecA, vecB);
  } catch (e) {
    embeddingError = e instanceof Error ? e.message : String(e);
  }

  if (embeddingError && !opts.leanOnJudge) {
    return {
      cosine: 0,
      passed: false,
      reason: `Embedding request failed: ${embeddingError}`,
    };
  }

  const cosineBelowGate =
    !embeddingError && cosine < config.similarityMinCosine;

  if (cosineBelowGate && !opts.leanOnJudge) {
    return {
      cosine,
      passed: false,
      reason: `Cosine ${cosine.toFixed(3)} below threshold ${config.similarityMinCosine} — rules are mathematically distinct.`,
    };
  }

  let judge: JudgeVerdict;
  try {
    judge = await judgeEquivalence(candidate, golden, domain);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {
      cosine,
      passed: false,
      reason: `Judge request failed: ${msg}`,
    };
  }

  const passed =
    judge.verdict === "equivalent" ||
    (judge.verdict === "partial" && config.similarityAcceptPartial);

  const cosinePart = embeddingError
    ? "Cosine: N/A (embedding unavailable)"
    : `Cosine ${cosine.toFixed(3)}` +
      (cosineBelowGate ? " (below gate, judge overrode)" : "");

  return {
    cosine,
    judge,
    passed,
    reason:
      `${cosinePart} | Judge: ${judge.verdict}` +
      (judge.reason ? ` — ${judge.reason}` : ""),
  };
}
