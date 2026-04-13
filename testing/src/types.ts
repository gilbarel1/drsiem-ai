// ---------------------------------------------------------------------------
// Shared types for the DrSIEM-AI test harness
// ---------------------------------------------------------------------------

/** One row normalised from rules_test.csv */
export interface TestCase {
  /** 1-based row index */
  id: number;
  name: string;
  dataSources: string[];
  techniques: string[];
  rule: string;
  source: string;
  sourcetype: string;
  date: string;
}

// ---------------------------------------------------------------------------
// Stream / response types
// ---------------------------------------------------------------------------

/** A raw SSE-decoded JSON event from the /chat endpoint */
export interface StreamEvent {
  type: string;
  [key: string]: unknown;
}

/** Parsed subagent activity emitted as a data part in the stream */
export interface SubagentActivity {
  agentId: string;
  agentName: string;
  event: "started" | "tool-call" | "tool-result" | "completed";
  toolName?: string;
  toolInput?: unknown;
  toolOutput?: unknown;
}

/** All meaningful artefacts collected while consuming one response stream */
export interface CollectedResponse {
  /** Full concatenated assistant text */
  responseText: string;
  /** Unique agent names that emitted at least one "completed" event */
  agentsInvoked: string[];
  /** All raw stream events (for debugging) */
  rawEvents: StreamEvent[];
  /** Wall-clock time from send to stream close, in ms */
  durationMs: number;
  /** Error message if the request itself failed */
  error?: string;
}

// ---------------------------------------------------------------------------
// Evaluation types
// ---------------------------------------------------------------------------

export interface EvalResult {
  passed: boolean;
  reason: string;
  expected?: string[];
  actual?: string[];
  /** Optional named metrics (e.g. hit rate, false-positive rate) displayed in the report */
  metrics?: Record<string, string>;
}

export interface TestEvaluations {
  /** Does the response contain (or reference) valid Splunk SPL constructs? */
  validSplunkRuleReturned: EvalResult;
  /** Does the response text mention all expected MITRE technique IDs? */
  correctTechniquesIdentified: EvalResult;
  /** Did the appropriate subagent(s) fire during the response? */
  correctAgentsInvoked: EvalResult;
}

// ---------------------------------------------------------------------------
// Result / summary types
// ---------------------------------------------------------------------------

export type TestStatus = "pass" | "fail" | "error";

export interface TestResult {
  testCase: TestCase;
  /** The prompt sent to the system for this test case */
  prompt: string;
  response: CollectedResponse;
  evaluations: TestEvaluations;
  status: TestStatus;
}

export interface TestSummary {
  totalTests: number;
  passed: number;
  failed: number;
  errors: number;
  passRate: string;
  totalDurationMs: number;
  results: TestResult[];
}
