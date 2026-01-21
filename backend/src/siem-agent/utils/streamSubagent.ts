import { ToolLoopAgent } from 'ai';

// Types for agent events
export type TextEvent = {
    type: 'text';
    text: string;
};

export type ToolEvent = {
    type: 'tool';
    toolCallId: string;
    toolName: string;
    input: Record<string, unknown>;
    output?: Record<string, unknown>;
    status: 'pending' | 'complete';
};

export type AgentEvent = TextEvent | ToolEvent;

// Output type for subagent streaming
export type SubagentStreamOutput = {
    status: 'streaming' | 'complete';
    events: AgentEvent[];
};

/**
 * Streams a subagent's response with interleaved text and tool call events.
 * 
 * @param agent - The ToolLoopAgent to stream
 * @param userMessage - The user message to send to the agent
 * @returns An async generator yielding SubagentStreamOutput
 * 
 * @example
 * ```ts
 * const mathTool = tool({
 *   inputSchema: z.object({ question: z.string() }),
 *   outputSchema: subagentOutputSchema,
 *   execute: async function* (input) {
 *     yield* streamSubagent(mathAgent, input.question);
 *   },
 * });
 * ```
 */
export async function* streamSubagent(
    agent: ToolLoopAgent<never, any, any>,
    userMessage: string
): AsyncGenerator<SubagentStreamOutput, SubagentStreamOutput, unknown> {
    const result = await agent.stream({
        messages: [
            {
                role: 'user',
                content: userMessage,
            },
        ],
    });

    // Track events in order
    const events: AgentEvent[] = [];
    // Track the index of the current text event (to append text deltas)
    let currentTextEventIndex: number | null = null;

    // Process the full stream to capture events in order
    for await (const part of result.fullStream) {
        if (part.type === 'text-delta') {
            // If we have a current text event, append to it
            if (currentTextEventIndex !== null && events[currentTextEventIndex]?.type === 'text') {
                (events[currentTextEventIndex] as TextEvent).text += part.text;
            } else {
                // Create a new text event
                events.push({ type: 'text', text: part.text });
                currentTextEventIndex = events.length - 1;
            }

            yield {
                status: 'streaming' as const,
                events: [...events],
            };
        }

        // When a tool call happens, add it and reset currentTextEventIndex
        // so the next text goes after the tool
        if (part.type === 'tool-call') {
            events.push({
                type: 'tool',
                toolCallId: part.toolCallId,
                toolName: part.toolName,
                input: (part.args || (part as any).input) as Record<string, unknown>,
                status: 'pending',
            });
            currentTextEventIndex = null; // Next text will be a new event

            yield {
                status: 'streaming' as const,
                events: [...events],
            };
        }

        // Update tool result
        if (part.type === 'tool-result') {
            const toolEventIndex = events.findIndex(
                e => e.type === 'tool' && e.toolCallId === part.toolCallId
            );
            if (toolEventIndex !== -1) {
                const toolEvent = events[toolEventIndex] as ToolEvent;
                events[toolEventIndex] = {
                    ...toolEvent,
                    output: (part.result || (part as any).output) as Record<string, unknown>,
                    status: 'complete',
                };

                yield {
                    status: 'streaming' as const,
                    events: [...events],
                };
            }
        }
    }

    // Return the final complete output
    return {
        status: 'complete' as const,
        events,
    };
}

// Re-export the Zod schema for use in tool definitions
import { z } from 'zod/v4';

export const agentEventSchema = z.discriminatedUnion('type', [
    z.object({
        type: z.literal('text'),
        text: z.string(),
    }),
    z.object({
        type: z.literal('tool'),
        toolCallId: z.string(),
        toolName: z.string(),
        input: z.record(z.string(), z.unknown()),
        output: z.record(z.string(), z.unknown()).optional(),
        status: z.enum(['pending', 'complete']),
    }),
]);

export const subagentOutputSchema = z.object({
    status: z.enum(['streaming', 'complete']),
    events: z.array(agentEventSchema),
});

