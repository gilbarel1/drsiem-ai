/**
 * runner.ts
 * ---------
 * Responsible for building test prompts and sending them to the DrSIEM-AI
 * /chat endpoint, then consuming and parsing the SSE response stream.
 *
 * Authentication: The endpoint requires a betterAuth session cookie.
 * Set TEST_SESSION_COOKIE in your .env file (see .env.example).
 */
import type { CollectedResponse, StreamEvent, SubagentActivity, TestCase } from "./types";

// ---------------------------------------------------------------------------
// Config (resolved at runtime from process.env)
// ---------------------------------------------------------------------------
export interface RunnerConfig {
  /** Backend base URL, e.g. http://localhost:3002 */
  backendUrl: string;
  /** Value of the `better-auth.session_token` cookie (or the full Cookie header) */
  sessionCookie: string;
  /** Per-request timeout in milliseconds (default 120 000) */
  timeoutMs?: number;
  /** Delay between successive test requests in ms (default 1 500) */
  delayMs?: number;
}

// ---------------------------------------------------------------------------
// Prompt builder
// ---------------------------------------------------------------------------

/**
 * Constructs a natural-language prompt from a test case.
 * The prompt asks the orchestrator to:
 *  1. Identify the MITRE ATT&CK technique(s) the rule detects.
 *  2. Validate the SPL syntax / structure.
 * This exercises both the ttpSubAgent and ruleGenSubAgent / optimizerSubAgent.
 */
export function buildPrompt(tc: TestCase): string {
  const techniqueHint =
    tc.techniques.length > 0
      ? `\n\nExpected MITRE ATT&CK technique(s): ${tc.techniques.join(", ")}`
      : "";

  const dataSourceLine =
    tc.dataSources.length > 0
      ? `\nData source(s): ${tc.dataSources.join(", ")}`
      : "";

  return (
    `Analyze this Splunk detection rule named "${tc.name}".\n\n` +
    `Rule:\n\`\`\`spl\n${tc.rule}\n\`\`\`` +
    `${dataSourceLine}${techniqueHint}\n\n` +
    `Please:\n` +
    `1. Identify the MITRE ATT&CK technique(s) this rule detects.\n` +
    `2. Validate the SPL syntax and confirm whether the rule is correctly formed.\n` +
    `3. Briefly suggest any improvements if applicable.`
  );
}

// ---------------------------------------------------------------------------
// SSE stream consumer
// ---------------------------------------------------------------------------

/**
 * Reads a fetch Response whose body is an SSE (text/event-stream) or
 * newline-delimited JSON stream and returns all decoded JSON events.
 */
async function consumeSSEStream(
  response: Response,
  signal: AbortSignal
): Promise<StreamEvent[]> {
  if (!response.body) return [];

  const events: StreamEvent[] = [];
  const decoder = new TextDecoder();
  const reader = response.body.getReader();
  let buffer = "";

  try {
    while (true) {
      if (signal.aborted) break;
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      // Process complete lines
      const lines = buffer.split("\n");
      // Keep the last (potentially incomplete) line in the buffer
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        const trimmed = line.trim();

        // SSE data line
        if (trimmed.startsWith("data:")) {
          const payload = trimmed.slice(5).trim();
          if (payload === "[DONE]" || payload === "") continue;
          try {
            const parsed = JSON.parse(payload) as StreamEvent;
            events.push(parsed);
          } catch {
            // Not valid JSON – skip (e.g. heartbeat pings)
          }
        }
        // Plain JSON lines (ndjson fallback)
        else if (trimmed.startsWith("{")) {
          try {
            const parsed = JSON.parse(trimmed) as StreamEvent;
            events.push(parsed);
          } catch {
            // ignore
          }
        }
      }
    }
  } finally {
    reader.releaseLock();
  }

  return events;
}

// ---------------------------------------------------------------------------
// Event → artefact extraction
// ---------------------------------------------------------------------------

/**
 * Walks the raw stream events and produces a CollectedResponse.
 *
 * The Vercel AI SDK's toUIMessageStream emits events such as:
 *   - { type: "text-delta", delta: "..." }          – assistant text chunk
 *   - { type: "tool-input-available", toolName: "ttpSubAgent", ... }
 *   - { type: "tool-result-available", toolName: "ttpSubAgent", ... }
 *   - { type: "data-subagentActivity", data: { agentName, event, ... } }  (custom)
 *   - { type: "finish-message" }
 */
function extractArtefacts(events: StreamEvent[], durationMs: number): CollectedResponse {
  let responseText = "";
  const agentSet = new Set<string>();

  for (const ev of events) {
    const type = ev.type as string;

    // ── Text deltas ────────────────────────────────────────────────────────
    if (type === "text-delta") {
      responseText += (ev.delta as string) ?? "";
    }

    // ── Vercel AI SDK tool events ──────────────────────────────────────────
    // Both input and result events carry the toolName, so we capture either.
    if (
      type === "tool-input-available" ||
      type === "tool-result-available" ||
      type === "tool-call" ||
      type === "tool-result"
    ) {
      const toolName = (ev.toolName ?? ev.tool_name ?? ev.name) as string | undefined;
      if (toolName) agentSet.add(toolName);
    }

    // ── Custom data parts (subagentActivity, title, …) ────────────────────
    if (type?.startsWith("data-")) {
      const data = ev.data as Record<string, unknown> | undefined;
      if (data && typeof data === "object") {
        const activity = data as unknown as SubagentActivity;
        if (activity.agentName && activity.event === "completed") {
          agentSet.add(activity.agentName);
        }
      }
    }

    // ── Vercel AI SDK "data" array events ─────────────────────────────────
    if (type === "data") {
      const dataArr = Array.isArray(ev.value) ? ev.value : [ev.value];
      for (const item of dataArr) {
        if (item && typeof item === "object") {
          const a = item as SubagentActivity;
          if (a.agentName && a.event === "completed") {
            agentSet.add(a.agentName);
          }
        }
      }
    }
  }

  return {
    responseText: responseText.trim(),
    agentsInvoked: Array.from(agentSet),
    rawEvents: events,
    durationMs,
  };
}

// ---------------------------------------------------------------------------
// Single test runner
// ---------------------------------------------------------------------------

/**
 * Sends one test case to the /chat endpoint and returns the collected response.
 */
export async function runTestCase(
  tc: TestCase,
  prompt: string,
  config: RunnerConfig
): Promise<CollectedResponse> {
  const chatId = crypto.randomUUID();
  const messageId = crypto.randomUUID();
  const timeoutMs = config.timeoutMs ?? 120_000;

  const body = JSON.stringify({
    id: chatId,
    message: {
      id: messageId,
      role: "user",
      parts: [{ type: "text", text: prompt }],
    },
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const startTime = Date.now();

  try {
    const response = await fetch(`${config.backendUrl}/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: config.sessionCookie,
      },
      body,
      signal: controller.signal,
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      return {
        responseText: "",
        agentsInvoked: [],
        rawEvents: [],
        durationMs: Date.now() - startTime,
        error: `HTTP ${response.status}: ${errText}`,
      };
    }

    const events = await consumeSSEStream(response, controller.signal);
    clearTimeout(timer);
    const durationMs = Date.now() - startTime;
    return extractArtefacts(events, durationMs);
  } catch (err: unknown) {
    clearTimeout(timer);
    const msg = err instanceof Error ? err.message : String(err);
    const isTimeout = msg.toLowerCase().includes("abort") || msg.toLowerCase().includes("timeout");
    return {
      responseText: "",
      agentsInvoked: [],
      rawEvents: [],
      durationMs: Date.now() - startTime,
      error: isTimeout ? `Request timed out after ${timeoutMs}ms` : msg,
    };
  }
}

// ---------------------------------------------------------------------------
// Batch runner
// ---------------------------------------------------------------------------

export type OnProgressCallback = (
  current: number,
  total: number,
  result: {
    id: number;
    name: string;
    durationMs: number;
    error?: string;
  }
) => void;

/**
 * Runs all test cases sequentially (one at a time) to avoid flooding the API.
 * Calls `onProgress` after each case completes.
 */
export async function runAllTestCases(
  testCases: TestCase[],
  config: RunnerConfig,
  onProgress?: OnProgressCallback
): Promise<Array<{ testCase: TestCase; prompt: string; response: CollectedResponse }>> {
  const delayMs = config.delayMs ?? 1_500;
  const results: Array<{ testCase: TestCase; prompt: string; response: CollectedResponse }> = [];

  for (let i = 0; i < testCases.length; i++) {
    const tc = testCases[i];
    const prompt = buildPrompt(tc);
    const response = await runTestCase(tc, prompt, config);

    results.push({ testCase: tc, prompt, response });

    onProgress?.(i + 1, testCases.length, {
      id: tc.id,
      name: tc.name,
      durationMs: response.durationMs,
      error: response.error,
    });

    // Throttle between requests (skip delay after last test)
    if (i < testCases.length - 1) {
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }

  return results;
}
