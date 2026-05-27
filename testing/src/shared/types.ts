/**
 * Shared types for the per-agent DrSIEM-AI test harness.
 */

export type AgentKey = "translator" | "cti" | "optimizer" | "ttp" | "rule-gen";

export interface StreamEvent {
  type: string;
  [key: string]: unknown;
}

export interface SubagentActivity {
  agentId?: string;
  agentName?: string;
  event?: "started" | "tool-call" | "tool-result" | "completed";
  toolName?: string;
}

export interface CollectedResponse {
  responseText: string;
  agentsInvoked: string[];
  rawEvents: StreamEvent[];
  durationMs: number;
  error?: string;
}

export interface EvalCheck {
  label: string;
  passed: boolean;
  /**
   * When set to "warn" and `passed` is true, the reporter renders a warning
   * (⚠) icon instead of the usual checkmark. Used for informational checks
   * whose verdict shouldn't fail the test but is worth surfacing (e.g. the
   * CTI semantic-equivalence judge).
   */
  severity?: "warn";
  reason: string;
  metrics?: Record<string, string>;
}

export type TestStatus = "pass" | "fail" | "error";

export interface TestResult {
  id: number;
  label: string;
  prompt: string;
  response: CollectedResponse;
  /** Final extracted artefact (SIGMA YAML, SPL query, or decision title). */
  extracted?: string;
  /** Golden / expected value, if applicable. */
  expected?: string;
  checks: EvalCheck[];
  status: TestStatus;
}

export interface RunSummary {
  agent: AgentKey;
  startedAt: string;
  finishedAt: string;
  totalDurationMs: number;
  totalTests: number;
  passed: number;
  failed: number;
  errors: number;
  passRate: string;
  concurrency: number;
  config: Record<string, unknown>;
  results: TestResult[];
}
