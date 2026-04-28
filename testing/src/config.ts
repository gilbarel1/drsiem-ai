/**
 * config.ts
 * ---------
 * Reads all test-harness settings from environment variables (or .env).
 * No external dotenv package needed – Bun loads .env automatically.
 */

function parseIntOr(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const n = parseInt(value, 10);
  return isNaN(n) ? fallback : n;
}

function parseIds(value: string | undefined): number[] | undefined {
  if (!value) return undefined;
  return value
    .split(",")
    .map((s) => parseInt(s.trim(), 10))
    .filter((n) => !isNaN(n));
}

function parseFloatOr(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const n = parseFloat(value);
  return isNaN(n) ? fallback : n;
}

export const config = {
  /** Base URL of the DrSIEM backend, e.g. http://localhost:3002 */
  backendUrl: process.env.BACKEND_URL ?? "http://localhost:3002",

  /**
   * Full Cookie header value for authentication.
   * Get this from your browser's DevTools after logging in:
   *   Application → Cookies → copy the "better-auth.session_token" cookie value
   *   and set TEST_SESSION_COOKIE=better-auth.session_token=<value>
   */
  sessionCookie: process.env.TEST_SESSION_COOKIE ?? "",

  /** Path to the rules CSV file (default: testing/rules_test.csv) */
  csvPath: process.env.CSV_PATH,

  /** Path for the JSON results output file */
  outputJsonPath: process.env.OUTPUT_JSON,

  /** Per-request timeout in milliseconds */
  requestTimeoutMs: parseIntOr(process.env.REQUEST_TIMEOUT_MS, 120_000),

  /** Delay between successive requests in milliseconds */
  requestDelayMs: parseIntOr(process.env.REQUEST_DELAY_MS, 1_500),

  /**
   * Optional comma-separated list of row IDs to run.
   * e.g. TEST_IDS=1,3,5 will only run rows 1, 3, and 5 from the CSV.
   * Leave unset to run all rows.
   */
  testIds: parseIds(process.env.TEST_IDS),

  /** Set to "false" to suppress the per-test detail block */
  verbose: process.env.VERBOSE !== "false",

  // ── Similarity check (step 3) ───────────────────────────────────────────
  /** OpenRouter API key — required for embeddings + LLM judge in similarity.ts */
  openrouterApiKey: process.env.OPENROUTER_API_KEY ?? "",

  /** Cosine-similarity fast-fail threshold; below this, step 3 fails without judge */
  similarityMinCosine: parseFloatOr(process.env.SIMILARITY_MIN_COSINE, 0.45),

  /** Model used by the LLM judge */
  similarityJudgeModel:
    process.env.SIMILARITY_JUDGE_MODEL ?? "google/gemini-3-flash-preview",

  /** If true, judge "partial" verdict counts as a soft pass */
  similarityAcceptPartial: process.env.SIMILARITY_ACCEPT_PARTIAL === "true",
};
