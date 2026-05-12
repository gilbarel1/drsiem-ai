/**
 * config.ts
 * ---------
 * Reads all test-harness settings from environment variables (or .env).
 * Bun loads .env automatically — no dotenv package required.
 */

function parseIntOr(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const n = parseInt(value, 10);
  return isNaN(n) ? fallback : n;
}

function parseFloatOr(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const n = parseFloat(value);
  return isNaN(n) ? fallback : n;
}

function parseIds(value: string | undefined): number[] | undefined {
  if (!value) return undefined;
  const ids = value
    .split(",")
    .map((s) => parseInt(s.trim(), 10))
    .filter((n) => !isNaN(n));
  return ids.length > 0 ? ids : undefined;
}

export const config = {
  backendUrl: process.env.BACKEND_URL ?? "http://localhost:3002",
  sessionCookie: process.env.TEST_SESSION_COOKIE ?? "",

  concurrency: Math.max(1, parseIntOr(process.env.CONCURRENCY, 4)),
  requestTimeoutMs: parseIntOr(process.env.REQUEST_TIMEOUT_MS, 120_000),

  testIds: parseIds(process.env.TEST_IDS),
  testLimit: process.env.TEST_LIMIT
    ? Math.max(1, parseIntOr(process.env.TEST_LIMIT, 0))
    : undefined,

  datasets: {
    translator:
      process.env.TRANSLATOR_DATASET ?? "./sigma_to_splunk_dataset.xlsx",
    cti: process.env.CTI_DATASET ?? "./cti_rules_dataset.jsonl",
    optimizer: process.env.OPTIMIZER_DATASET ?? "./optimization_dataset.xlsx",
    rules: process.env.RULES_DATASET ?? "./rules_test.csv",
  },

  openrouterApiKey: process.env.OPENROUTER_API_KEY ?? "",
  similarityMinCosine: parseFloatOr(process.env.SIMILARITY_MIN_COSINE, 0.45),
  similarityJudgeModel:
    process.env.SIMILARITY_JUDGE_MODEL ?? "google/gemini-3-flash-preview",
  similarityAcceptPartial: process.env.SIMILARITY_ACCEPT_PARTIAL === "true",

  verbose: process.env.VERBOSE !== "false",
};

/**
 * CTI defaults to first 10 rows when neither TEST_IDS nor TEST_LIMIT is set.
 * Other agents default to running the full dataset.
 */
export function resolveLimit(agent: string): number | undefined {
  if (config.testIds && config.testIds.length > 0) return undefined;
  if (config.testLimit !== undefined) return config.testLimit;
  if (agent === "cti") return 10;
  return undefined;
}
