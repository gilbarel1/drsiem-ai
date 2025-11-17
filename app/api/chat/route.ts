import { orchestrator } from "@/ai/agents/orchestrator";
import { UIMessage, createUIMessageStreamResponse, smoothStream } from "ai";
import { toUIMessageStream } from "@ai-sdk/langchain";
import { AIMessage, HumanMessage } from "@langchain/core/messages";

// Allow streaming responses up to 30 seconds
export const maxDuration = 30;

export async function POST(req: Request) {
  const { messages }: { messages: UIMessage[] } = await req.json();

  const stream = orchestrator.streamEvents({
    messages: messages.map(message =>
      message.role == 'user'
        ? new HumanMessage(
            message.parts
              .map(part => (part.type === 'text' ? part.text : ''))
              .join(''),
          )
        : new AIMessage(
            message.parts
              .map(part => (part.type === 'text' ? part.text : ''))
              .join(''),
          ),
    ),
  }, { version: "v2"});

  return createUIMessageStreamResponse({
    stream: toUIMessageStream(stream)
  });
}
