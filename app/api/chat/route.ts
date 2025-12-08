import { orchestrator } from "@/ai/agents/orchestrator";
import { UIMessage, createUIMessageStreamResponse, smoothStream } from "ai";
import { toUIMessageStream } from "@ai-sdk/langchain";
import { AIMessage, HumanMessage } from "@langchain/core/messages";

// Allow streaming responses up to 30 seconds
export const maxDuration = 30;

// Keywords that indicate out-of-domain requests
const OUT_OF_DOMAIN_KEYWORDS = [
  "outside the operational domain",
  "outside the system's defined operational domain",
  "falls outside the defined operational domain",
];

export async function POST(req: Request) {
  const { messages }: { messages: UIMessage[] } = await req.json();

  let conversationHistory = messages.map(message =>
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
  );

  // Check if the previous AI message was an out-of-domain rejection
  if (conversationHistory.length >= 2) {
    const lastAIMessage = conversationHistory[conversationHistory.length - 2];
    if (lastAIMessage instanceof AIMessage) {
      const content = lastAIMessage.content.toString().toLowerCase();
      const isOutOfDomain = OUT_OF_DOMAIN_KEYWORDS.some(keyword => 
        content.includes(keyword.toLowerCase())
      );
      
      if (isOutOfDomain) {
        // Clear history
        console.log("[Orchestrator] Detected out-of-domain follow-up. Clearing conversation history.");
        conversationHistory = [conversationHistory[conversationHistory.length - 1]];
      }
    }
  }

  const stream = orchestrator.streamEvents({
    messages: conversationHistory,
  }, { version: "v2"});

  return createUIMessageStreamResponse({
    stream: toUIMessageStream(stream)
  });
}
