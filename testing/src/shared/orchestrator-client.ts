/**
 * orchestrator-client.ts
 * ----------------------
 * Thin client over POST /chat/ephemeral. Sends a single user prompt, consumes
 * the SSE stream, returns the concatenated assistant text and the set of
 * subagent names that fired.
 */

import { config } from "./config";
import type { CollectedResponse, StreamEvent, SubagentActivity } from "./types";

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
            // ignore heartbeats / non-JSON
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
        const a = data as unknown as SubagentActivity;
        if (a.agentName && a.event === "completed") agentSet.add(a.agentName);
      }
    }

    if (type === "data") {
      const dataArr = Array.isArray(ev.value) ? ev.value : [ev.value];
      for (const item of dataArr) {
        if (item && typeof item === "object") {
          const a = item as SubagentActivity;
          if (a.agentName && a.event === "completed") agentSet.add(a.agentName);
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

export async function sendChatRequest(prompt: string): Promise<CollectedResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.requestTimeoutMs);
  const startTime = Date.now();

  const body = JSON.stringify({
    message: {
      id: crypto.randomUUID(),
      role: "user",
      parts: [{ type: "text", text: prompt }],
    },
  });

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (config.sessionCookie) headers.Cookie = config.sessionCookie;

  try {
    const response = await fetch(`${config.backendUrl}/chat/ephemeral`, {
      method: "POST",
      headers,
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
      error: isTimeout
        ? `Request timed out after ${config.requestTimeoutMs}ms`
        : msg,
    };
  }
}
