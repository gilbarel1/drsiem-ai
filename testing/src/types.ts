// ---------------------------------------------------------------------------
// Shared types for the DrSIEM-AI test harness
// ---------------------------------------------------------------------------

/** One row normalised from rules_test.csv */
export interface TestCase {
  /** 1-based row index */
  id: number;
  name: string;
  techniqueName: string;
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

/** Result of the generate step — identify response plus the extracted sigma rule */
export interface GenerateResponse extends CollectedResponse {
  sigmaRule: string;
}

/** Result of the translate step — translate response plus the extracted SPL */
export interface TranslateResponse extends CollectedResponse {
  splRule: string;
}

/** Combined result of the 4-call test pipeline for a single test case */
export interface PipelineResult {
  identify: CollectedResponse;
  generate: GenerateResponse;
  translate: TranslateResponse;
  totalDurationMs: number;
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
  /** Does the identify-call response mention all expected MITRE technique IDs? */
  correctTechniquesIdentified: EvalResult;
  /** Did the TTP subagent fire during the identify call? */
  correctAgentsInvoked: EvalResult;
  /** Step 1 — ruleGen subagent fired and produced a SIGMA rule */
  sigmaRuleGenerated: EvalResult;
  /** Step 2 — translator subagent fired and produced Splunk SPL */
  splRuleTranslated: EvalResult;
  /** Step 3 — translated SPL semantically matches the golden rule */
  semanticMatch: EvalResult;
}

// ---------------------------------------------------------------------------
// Result / summary types
// ---------------------------------------------------------------------------

export type TestStatus = "pass" | "fail" | "error";

export interface TestResult {
  testCase: TestCase;
  /** The identify-call prompt (retained for reference) */
  prompt: string;
  response: PipelineResult;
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
