/**
 * runner.ts
 * ---------
 * Drives the 4-call test pipeline for each test case:
 *   1. Identify call   — asks the orchestrator to identify the MITRE technique(s)
 *                        behind the golden SPL rule (exercises ttpSubAgent).
 *   2. Generate call   — asks the orchestrator to generate a SIGMA rule for the
 *                        technique_name (exercises ruleGenSubAgent).
 *   3. Translate call  — asks the orchestrator to translate the generated SIGMA
 *                        rule to Splunk SPL (exercises translatorSubAgent).
 *   4. Compare (local) — step 3 similarity check runs in the evaluator.
 *
 * Authentication: the endpoint requires a betterAuth session cookie.
 * Set TEST_SESSION_COOKIE in your .env file (see testing/.env.example).
 */
import type {
  CollectedResponse,
  GenerateResponse,
  PipelineResult,
  StreamEvent,
  SubagentActivity,
  TestCase,
  TranslateResponse,
} from "./types";

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------
export interface RunnerConfig {
  backendUrl: string;
  sessionCookie: string;
  timeoutMs?: number;
  delayMs?: number;
}

// ---------------------------------------------------------------------------
// Prompt builders
// ---------------------------------------------------------------------------

/** Identify-call prompt (unchanged behaviour; MITRE + agent-fire signal). */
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
    `Please identify the MITRE ATT&CK technique(s) this rule detects.`
  );
}

/** Step 1 prompt — generate a SIGMA rule for the given technique. */
export function buildGeneratePrompt(tc: TestCase): string {
  const idHint =
    tc.techniques.length > 0
      ? ` (MITRE IDs: ${tc.techniques.join(", ")})`
      : "";
  return (
    `Generate a SIGMA detection rule for the following attack technique: ` +
    `"${tc.techniqueName}"${idHint}.\n\n` +
    `Delegate to the ruleGen subagent. Return the complete SIGMA rule inside a ` +
    "```yaml fenced code block. Do not summarise or truncate the rule."
  );
}

/** Step 2 prompt — translate the provided SIGMA rule to Splunk SPL. */
export function buildTranslatePrompt(sigmaRule: string): string {
  return (
    `Translate the following SIGMA detection rule into Splunk SPL.\n\n` +
    `Delegate to the translator subagent. Return the translated query inside a ` +
    "```spl fenced code block. Do not omit any part of the rule.\n\n" +
    "```yaml\n" +
    sigmaRule +
    "\n```"
  );
}

// ---------------------------------------------------------------------------
// Code-fence extraction
// ---------------------------------------------------------------------------

/**
 * Extracts the first fenced code block matching any of the given language tags.
 * Falls back to the first untagged ``` block if none tagged match.
 * Returns "" when no block is present.
 */
function extractCodeFence(text: string, langs: string[]): string {
  // Tagged fences first
  for (const lang of langs) {
    const re = new RegExp("```" + lang + "\\s*\\n([\\s\\S]*?)```", "i");
    const m = text.match(re);
    if (m && m[1]) return m[1].trim();
  }
  // Any fenced block as fallback
  const any = text.match(/```[a-z]*\s*\n([\s\S]*?)```/i);
  return any && any[1] ? any[1].trim() : "";
}

// ---------------------------------------------------------------------------
// SSE stream consumer
// ---------------------------------------------------------------------------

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

      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        const trimmed = line.trim();

        if (trimmed.startsWith("data:")) {
          const payload = trimmed.slice(5).trim();
          if (payload === "[DONE]" || payload === "") continue;
          try {
            events.push(JSON.parse(payload) as StreamEvent);
          } catch {
            // skip heartbeats
          }
        } else if (trimmed.startsWith("{")) {
          try {
            events.push(JSON.parse(trimmed) as StreamEvent);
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

function extractArtefacts(
  events: StreamEvent[],
  durationMs: number
): CollectedResponse {
  let responseText = "";
  const agentSet = new Set<string>();

  for (const ev of events) {
    const type = ev.type as string;

    if (type === "text-delta") {
      responseText += (ev.delta as string) ?? "";
    }

    if (
      type === "tool-input-available" ||
      type === "tool-result-available" ||
      type === "tool-call" ||
      type === "tool-result"
    ) {
      const toolName = (ev.toolName ?? ev.tool_name ?? ev.name) as
        | string
        | undefined;
      if (toolName) agentSet.add(toolName);
    }

    if (type?.startsWith("data-")) {
      const data = ev.data as Record<string, unknown> | undefined;
      if (data && typeof data === "object") {
        const activity = data as unknown as SubagentActivity;
        if (activity.agentName && activity.event === "completed") {
          agentSet.add(activity.agentName);
        }
      }
    }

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
// Low-level single call
// ---------------------------------------------------------------------------

async function sendChatRequest(
  prompt: string,
  config: RunnerConfig
): Promise<CollectedResponse> {
  const messageId = crypto.randomUUID();
  const timeoutMs = config.timeoutMs ?? 120_000;

  const body = JSON.stringify({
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
    const response = await fetch(`${config.backendUrl}/chat/ephemeral`, {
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
    return extractArtefacts(events, Date.now() - startTime);
  } catch (err: unknown) {
    clearTimeout(timer);
    const msg = err instanceof Error ? err.message : String(err);
    const isTimeout =
      msg.toLowerCase().includes("abort") ||
      msg.toLowerCase().includes("timeout");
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
// Pipeline runner
// ---------------------------------------------------------------------------

/**
 * Runs all four stages for one test case and returns the combined result.
 * Stages 2 and 3 are sequenced because step 3 consumes step 2's output.
 * Between stages we wait `config.delayMs` to avoid hammering the backend.
 */
export async function runPipeline(
  tc: TestCase,
  cfg: RunnerConfig
): Promise<{ prompt: string; pipeline: PipelineResult }> {
  const delayMs = cfg.delayMs ?? 1_500;
  const startTotal = Date.now();

  // ── 1. Identify ───────────────────────────────────────────────────────────
  const identifyPrompt = buildPrompt(tc);
  const identify = await sendChatRequest(identifyPrompt, cfg);
  await sleep(delayMs);

  // ── 2. Generate SIGMA rule ────────────────────────────────────────────────
  const genPrompt = buildGeneratePrompt(tc);
  const genResp = await sendChatRequest(genPrompt, cfg);
  const sigmaRule = extractCodeFence(genResp.responseText, ["yaml", "sigma"]);
  const generate: GenerateResponse = { ...genResp, sigmaRule };
  await sleep(delayMs);

  // ── 3. Translate SIGMA → SPL ──────────────────────────────────────────────
  let translate: TranslateResponse;
  if (!sigmaRule) {
    translate = {
      responseText: "",
      agentsInvoked: [],
      rawEvents: [],
      durationMs: 0,
      error:
        "Skipped — step 1 did not produce an extractable SIGMA rule in a ```yaml block.",
      splRule: "",
    };
  } else {
    const trPrompt = buildTranslatePrompt(sigmaRule);
    const trResp = await sendChatRequest(trPrompt, cfg);
    const splRule = extractCodeFence(trResp.responseText, ["spl", "splunk"]);
    translate = { ...trResp, splRule };
  }

  return {
    prompt: identifyPrompt,
    pipeline: {
      identify,
      generate,
      translate,
      totalDurationMs: Date.now() - startTotal,
    },
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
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
    generated: boolean;
    translated: boolean;
    error?: string;
  }
) => void;

/**
 * Runs all test cases sequentially. A delay between cases is applied after
 * the final stage of each case.
 */
export async function runAllTestCases(
  testCases: TestCase[],
  cfg: RunnerConfig,
  onProgress?: OnProgressCallback
): Promise<Array<{ testCase: TestCase; prompt: string; response: PipelineResult }>> {
  const delayMs = cfg.delayMs ?? 1_500;
  const results: Array<{
    testCase: TestCase;
    prompt: string;
    response: PipelineResult;
  }> = [];

  for (let i = 0; i < testCases.length; i++) {
    const tc = testCases[i];
    const { prompt, pipeline } = await runPipeline(tc, cfg);

    results.push({ testCase: tc, prompt, response: pipeline });

    const firstError =
      pipeline.identify.error ?? pipeline.generate.error ?? pipeline.translate.error;

    onProgress?.(i + 1, testCases.length, {
      id: tc.id,
      name: tc.name,
      durationMs: pipeline.totalDurationMs,
      generated: Boolean(pipeline.generate.sigmaRule),
      translated: Boolean(pipeline.translate.splRule),
      error: firstError,
    });

    if (i < testCases.length - 1) {
      await sleep(delayMs);
    }
  }

  return results;
}
