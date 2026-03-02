# DrSIEM-AI Test Harness

A standalone Bun script that sends the detection rules from `rules_test.csv` through the live DrSIEM-AI system one at a time, evaluates the responses, and produces a scored summary report.

> **This component is not part of the system.** It acts as an external client — identical to a real user — and is intended to be run against a running instance of the backend.

---

## Quick Start

> Complete end-to-end steps in order.

**1. Start the app (Terminal 1 — keep this running)**
```bash
# From the project root
cd postgres && docker compose up -d
cd ..
bun dev
```
This starts the backend on port **3002** and the frontend on port **3003**.

**2. Log in and obtain the session cookie**
1. Open **http://localhost:3003** in your browser and sign in with Google.
2. Open DevTools (`F12`) → **Application** (Chrome/Edge) or **Storage** (Firefox) → **Cookies** → `http://localhost:3003`.
3. Find the cookie named **`better-auth.session_token`** and copy its **Value**.

**3. Configure the test harness (first time only)**
```bash
# From the project root
cd testing
copy .env.example .env      # Windows
# cp .env.example .env      # macOS / Linux / Git Bash
bun install
```
Open `testing/.env` and set:
```
TEST_SESSION_COOKIE=better-auth.session_token=<paste value here>
```

**4. Run the tests (Terminal 2 — app must still be running)**
```bash
# From the testing/ directory
bun run test
```

All output is printed to the terminal. A `test-results.json` file is also written to `testing/` after each run.

---

## Architecture

```
testing/
├── src/
│   ├── config.ts      – Reads all settings from environment variables
│   ├── types.ts       – Shared TypeScript types
│   ├── parse-csv.ts   – CSV parser: converts rules_test.csv → TestCase[]
│   ├── runner.ts      – Component 1: sends queries to /chat, streams responses
│   ├── evaluator.ts   – Component 2: scores each response against expectations
│   ├── reporter.ts    – Formats and prints the results; writes test-results.json
│   └── index.ts       – Entry point: orchestrates load → run → evaluate → report
├── rules_test.csv     – Input: detection rules to test
├── .env.example       – Environment variable template
├── package.json
└── tsconfig.json
```

### Component 1 – Runner (`runner.ts`)

- Reads each `TestCase` and builds a structured prompt that asks the system to:
  1. Identify MITRE ATT&CK technique(s) the rule detects.
  2. Validate the SPL syntax and confirm the rule is well-formed.
- Sends `POST /chat` to the backend (same endpoint the frontend uses).
- Consumes the SSE response stream, collects text chunks and tool-call events.
- Returns a `CollectedResponse` with: full text, list of agents that fired, raw events, and wall-clock duration.

### Component 2 – Evaluator (`evaluator.ts`)

Scores three criteria per test case:

| Check | What it looks for |
|---|---|
| **SPL rule referenced/validated** | Presence of SPL keywords (`\| tstats`, `\| stats`, `\| eval`, …) or explicit SPL validity statements in the response |
| **MITRE techniques identified** | All expected technique IDs (e.g. `T1003.006`) appear in the response text |
| **Correct agents invoked** | At least one of `ttpSubAgent` (for technique analysis) and/or `ruleGenSubAgent`/`optimizerSubAgent` (for rule validation) fired |

Each check returns `passed: true|false` with a human-readable reason, expected values, and actual values.

---

## Prerequisites

- [Bun](https://bun.sh) ≥ 1.x
- [Docker](https://www.docker.com/) (for Postgres)
- The full DrSIEM-AI stack must be running — see Quick Start above

> **Port reference**
> - `http://localhost:3002` — backend API (what the test harness calls)
> - `http://localhost:3003` — frontend UI (where you log in to get the cookie)

---

## Setup

Run once before the first test run:

```bash
cd testing
copy .env.example .env      # Windows
# cp .env.example .env      # macOS / Linux / Git Bash
bun install
```

Then open `testing/.env` and fill in `TEST_SESSION_COOKIE` (see Quick Start step 2 above for how to obtain it).

> The session is tied to your login. If you get `HTTP 401` errors during a test run, your session has expired — log in again at http://localhost:3003 and update the cookie value in `.env`.

---

## Running the tests

All commands run from the `testing/` directory. The app (Terminal 1) must be running.

```bash
# Run all test cases
bun run test

# Run a single test case (row 1 = first rule in the CSV)
# Set TEST_IDS in .env, then:
bun run test

# Suppress the per-test detail block (summary only)
bun run test:quiet
```

> **Windows note:** Inline env vars (`TEST_IDS=1 bun run test`) don't work in cmd.
> Set variables in `testing/.env` instead, or use Git Bash / PowerShell.

Row IDs are 1-based and match the order of rules in `rules_test.csv`. You can run multiple rows at once with `TEST_IDS=1,3,5`.

All options can be set in `testing/.env` — see the environment variable reference below.

---

## Output

### Console

```
╔══════════════════════════════════════╗
║      DrSIEM-AI Test Harness          ║
╚══════════════════════════════════════╝

Running 40 test case(s)…  (timeout: 120000ms, delay: 1500ms)

  ✓ [1/40] Windows AD Replication Request Initiated from Unsanctioned Location (12.3s)
  ✓ [2/40] CMD Carry Out String Command Parameter (9.8s)
  ...

════════════════════════════════════════
  DrSIEM-AI Test Results – Detailed
════════════════════════════════════════

✓ [1] Windows AD Replication Request…  PASS  (12.3s)
    ✓ SPL rule referenced/validated: Response contains SPL constructs (pipes/keywords).
    ✓ MITRE techniques identified: All expected technique ID(s) found in response.
    ✓ Expected agents invoked: Both a TTP agent and a rule-related agent were invoked.
      Agents: ttpSubAgent, optimizerSubAgent

...

════════════════════════════════════════
  Test Summary
════════════════════════════════════════
  Total    : 40
  Results  : 36 passed, 3 failed, 1 errored
  Pass rate: 90.0%
  Duration : 8m 32s

  Per-check scores:
    SPL rule validation   : 38/40
    MITRE identification  : 36/40
    Agents invoked        : 37/40
```

### JSON file

A `test-results.json` file is written to the `testing/` directory containing the full structured results (raw events are omitted to keep the file manageable). The path can be overridden with `OUTPUT_JSON`.

---

## Environment variable reference

| Variable | Default | Description |
|---|---|---|
| `TEST_SESSION_COOKIE` | *(required)* | Full `Cookie` header value (e.g. `better-auth.session_token=abc123`) |
| `BACKEND_URL` | `http://localhost:3002` | Base URL of the DrSIEM backend |
| `CSV_PATH` | `./rules_test.csv` | Path to the input CSV |
| `OUTPUT_JSON` | `./test-results.json` | Path for the JSON results file |
| `REQUEST_TIMEOUT_MS` | `120000` | Per-request timeout |
| `REQUEST_DELAY_MS` | `1500` | Delay between successive requests |
| `TEST_IDS` | *(all)* | Comma-separated row IDs to run |
| `VERBOSE` | `true` | Set to `false` to hide per-test details |
