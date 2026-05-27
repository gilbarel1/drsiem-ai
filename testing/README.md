# DrSIEM-AI Test Harness

A standalone Bun CLI that runs **one isolated test command per agent** against a live DrSIEM-AI backend. Each agent is driven by its own dataset, scored against golden references, and reported as a per-run JSON file plus a console summary.

> **This component is not part of the system.** It acts as an external client — identical to a real user — and is intended to be run against a running instance of the backend (`bun dev` from the repo root).

---

## Quick start

```bash
# 1. Enable the local-only test endpoint in backend/.env (required):
#       ENABLE_EPHEMERAL_CHAT=true
#    The harness hits POST /chat/ephemeral, which is gated behind this flag.
#    When unset/false the route returns 404 — that's the production default.

# 2. From the project root, start the stack (backend + frontend + Postgres):
cd postgres && docker compose up -d
cd ..
bun dev

# 3. In a second terminal:
cd testing
cp .env.example .env       # or: copy .env.example .env  (Windows)
bun install

# 4. Edit testing/.env and set at minimum:
#    OPENROUTER_API_KEY=...      # for translator + cti similarity checks

# 5. Run any agent test:
bun run test               # prints the usage banner
bun run test ttp           # runs the TTP agent against rules_test.csv
```

> **Local only.** `ENABLE_EPHEMERAL_CHAT=true` exposes an unauthenticated route
> and should never be enabled in production deployments.

---

## Commands

```
bun run test translator    # SIGMA → Splunk translation  (sigma_to_splunk_dataset.xlsx)
bun run test cti           # CTI report → SIGMA rule     (cti_rules_dataset.jsonl)
bun run test optimizer     # Rule deduplication decision (optimization_dataset.xlsx)
bun run test ttp           # MITRE ATT&CK mapping        (rules_test.csv)
bun run test rule-gen      # SIGMA generation            (rules_test.csv)
```

Running `bun run test` with no argument prints this banner and exits 0. Unknown agents exit 1 with the same banner.

Equivalent named scripts also exist: `bun run test:translator`, `bun run test:cti`, etc.

---

## What each agent tests

| Agent | Input | Golden | Pass criteria |
|---|---|---|---|
| **translator** | `Sigma Rule` (xlsx) | `Equivalent Splunk Rule` | `\`\`\`spl` block extracted **and** two-tier similarity (cosine + LLM judge) on SPL passes |
| **cti** | `text` (jsonl) | `rule` (SIGMA YAML) | `\`\`\`yaml` block extracted **and** two-tier similarity on SIGMA passes |
| **optimizer** | `Current YAML Rules` + `Duplicate YAML Rules` (xlsx) | `Rule to keep` (title) | Agent emits `FINAL_DECISION: keep "<title>"` **and** title literally matches the golden (trim + case-insensitive) |
| **ttp** | `detection_name` + `rule` (csv) | `techniques` (Python list) | Every expected MITRE technique ID appears in the agent's response (subset rule) |
| **rule-gen** | `technique_name` (csv) | — | Agent returns a non-empty `\`\`\`yaml` block (RuleGen's internal validator is trusted) |

---

## Parallelism

All cases for a given agent run through a bounded async pool. Default size is **4** in-flight orchestrator calls — override with `CONCURRENCY` in `.env`. Results are written in input order regardless of completion order.

---

## Scoping a run

Two complementary environment variables:

- `TEST_IDS=1,3,5` — run exactly these 1-based row IDs. Wins over `TEST_LIMIT` and over per-agent defaults.
- `TEST_LIMIT=10` — cap to first N rows when `TEST_IDS` is unset.

If neither is set:
- **CTI** defaults to the first **10 rows** of `cti_rules_dataset.jsonl` (to avoid burning credits on its ~57 MB report corpus).
- All other agents run the **full** dataset.

---

## Output

- Console: per-case progress line + (when `VERBOSE=true`, the default) a detailed report + a per-run summary.
- JSON: `testing/results/<agent>-<ISO-timestamp>.json` containing the full per-case data (raw stream events omitted to keep files manageable). The `results/` directory is created on first run and is `.gitignore`'d.

---

## Architecture

```
testing/
├── src/
│   ├── index.ts                        # CLI dispatcher
│   ├── shared/
│   │   ├── config.ts                   # Env parsing
│   │   ├── types.ts                    # Shared types
│   │   ├── orchestrator-client.ts      # POST /chat/ephemeral + SSE consumer
│   │   ├── code-fence.ts               # ```lang``` extractor
│   │   ├── similarity.ts               # Cosine + LLM-judge (SPL / SIGMA)
│   │   ├── pool.ts                     # Bounded async pool
│   │   ├── dataset-loaders.ts          # CSV / JSONL / XLSX
│   │   ├── reporter.ts                 # Console + JSON writer
│   │   └── agent-runner.ts             # Shared orchestration loop
│   └── agents/
│       ├── translator/run.ts
│       ├── cti/run.ts
│       ├── optimizer/run.ts
│       ├── ttp/run.ts
│       └── rule-gen/run.ts
├── results/                            # Per-run JSON (gitignored)
├── sigma_to_splunk_dataset.xlsx
├── cti_rules_dataset.jsonl
├── optimization_dataset.xlsx
├── rules_test.csv
├── package.json
├── .env.example
└── tsconfig.json
```

---

## Prerequisites

- [Bun](https://bun.sh) ≥ 1.x
- Docker (for Postgres) and the rest of the DrSIEM-AI stack running locally (`bun dev` from the repo root).
- An `OPENROUTER_API_KEY` — required for the embeddings + LLM judge used by the Translator and CTI evaluators.

> **Port reference**
> - `http://localhost:3002` — backend API (what the harness calls)
> - `http://localhost:3003` — frontend UI (where you log in to obtain a session cookie, if your backend requires one)

---

## Environment variable reference

| Variable | Default | Description |
|---|---|---|
| `BACKEND_URL` | `http://localhost:3002` | Backend API base URL |
| `TEST_SESSION_COOKIE` | *(empty)* | Optional cookie header value. `/chat/ephemeral` doesn't require auth but custom middleware may. |
| `OPENROUTER_API_KEY` | *(required for translator/cti)* | API key for embeddings + LLM judge |
| `CONCURRENCY` | `4` | Max parallel in-flight orchestrator calls |
| `REQUEST_TIMEOUT_MS` | `120000` | Per-request timeout |
| `TEST_IDS` | *(unset)* | Comma-separated 1-based row IDs to run |
| `TEST_LIMIT` | *(unset)* | Cap to first N rows when `TEST_IDS` is unset |
| `TRANSLATOR_DATASET` | `./sigma_to_splunk_dataset.xlsx` | Path override |
| `CTI_DATASET` | `./cti_rules_dataset.jsonl` | Path override |
| `OPTIMIZER_DATASET` | `./optimization_dataset.xlsx` | Path override |
| `RULES_DATASET` | `./rules_test.csv` | Path override (used by TTP and RuleGen) |
| `SIMILARITY_MIN_COSINE` | `0.45` | Cosine gate; below this the LLM judge is skipped and the case fails |
| `SIMILARITY_JUDGE_MODEL` | `google/gemini-3-flash-preview` | OpenRouter model for the judge |
| `SIMILARITY_ACCEPT_PARTIAL` | `false` | If `true`, judge verdict `partial` counts as a soft pass |
| `VERBOSE` | `true` | Set to `false` to hide per-test detail |

> **Windows note:** Inline env vars (`TEST_IDS=1 bun run test ttp`) don't work in `cmd`. Set them in `testing/.env` instead, or use PowerShell / Git Bash.
