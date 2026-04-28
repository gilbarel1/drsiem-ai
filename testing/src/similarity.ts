/**
 * similarity.ts
 * -------------
 * Two-tier semantic similarity check for Splunk SPL rules.
 *
 *   Tier 1 — OpenRouter embeddings + cosine similarity (cheap gate).
 *   Tier 2 — LLM judge that decides whether two SPL queries detect the same
 *            condition on the same data sources (returns structured JSON).
 *
 * Mirrors the embedding pattern from
 * `backend/src/siem-agent/agents/optimizer.ts` but adds the judge step.
 */

import { config } from "./config";

// ---------------------------------------------------------------------------
// Tier 1 — OpenRouter embeddings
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

export interface JudgeVerdict {
  verdict: "equivalent" | "partial" | "different";
  reason: string;
}

const JUDGE_SYSTEM_PROMPT =
  "You are a cybersecurity expert comparing two Splunk SPL detection rules. " +
  "Determine whether they detect the SAME condition on the SAME data sources. " +
  "Ignore cosmetic differences (field aliases, equivalent commands like `stats count` vs `eventstats`, " +
  "reordered clauses, comments, whitespace). Focus on: " +
  "(1) data sources / indexes / sourcetypes referenced, " +
  "(2) event filters / EventCodes / field predicates, " +
  "(3) aggregation logic and thresholds, " +
  "(4) the overall detection intent.\n\n" +
  "Respond with EXACTLY one line of JSON (no code fences, no prose): " +
  '{ "verdict": "equivalent" | "partial" | "different", "reason": "one short sentence" }\n' +
  '- "equivalent" = same detection logic and data sources.\n' +
  '- "partial"    = overlapping intent but meaningful differences (missing filters, different thresholds, extra/missing data sources).\n' +
  '- "different"  = different detection goal or incompatible data sources.';

function extractJsonVerdict(text: string): JudgeVerdict {
  // First try: raw JSON line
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
        };
      }
    } catch {
      // fall through
    }
  }
  return {
    verdict: "different",
    reason: `Judge returned unparseable output: ${text.slice(0, 200)}`,
  };
}

async function judgeSplEquivalence(
  translated: string,
  golden: string
): Promise<JudgeVerdict> {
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
          { role: "system", content: JUDGE_SYSTEM_PROMPT },
          {
            role: "user",
            content:
              "--- Translated SPL ---\n" +
              translated +
              "\n\n--- Golden SPL ---\n" +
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

export interface SimilarityResult {
  cosine: number;
  judge?: JudgeVerdict;
  passed: boolean;
  reason: string;
}

/**
 * Two-tier check:
 *  1. Compute cosine similarity on embeddings.
 *  2. If below threshold → fast-fail (no judge call).
 *  3. Otherwise → invoke LLM judge for a final verdict.
 */
export async function compareSplRules(
  translated: string,
  golden: string
): Promise<SimilarityResult> {
  if (!translated || !golden) {
    return {
      cosine: 0,
      passed: false,
      reason: !translated ? "Translated SPL is empty" : "Golden SPL is empty",
    };
  }

  let cosine = 0;
  try {
    const [vecA, vecB] = await getEmbeddings([translated, golden]);
    if (vecA && vecB) cosine = cosineSimilarity(vecA, vecB);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {
      cosine: 0,
      passed: false,
      reason: `Embedding request failed: ${msg}`,
    };
  }

  if (cosine < config.similarityMinCosine) {
    return {
      cosine,
      passed: false,
      reason: `Cosine ${cosine.toFixed(3)} below threshold ${config.similarityMinCosine} — rules are mathematically distinct.`,
    };
  }

  let judge: JudgeVerdict;
  try {
    judge = await judgeSplEquivalence(translated, golden);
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

  return {
    cosine,
    judge,
    passed,
    reason:
      `Cosine ${cosine.toFixed(3)} | Judge: ${judge.verdict}` +
      (judge.reason ? ` — ${judge.reason}` : ""),
  };
}
