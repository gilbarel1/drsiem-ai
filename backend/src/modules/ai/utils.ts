import { generateText, type UIMessagePart } from "ai";
import type { AIModel } from "./model";
import type { dataParts, MyTools, MyUIMessage } from "../../siem-agent/types";
import { openrouter } from "@openrouter/ai-sdk-provider";

export function convertToUIMessages(
  messages: AIModel.MessageSelect[]
): MyUIMessage[] {
  return messages.map((message) => ({
    id: message.id,
    role: message.role as "user" | "assistant" | "system",
    parts: message.parts as UIMessagePart<dataParts, MyTools>[],
  }));
}

export async function generateTitleFromUserMessage({
  message,
}: {
  message: MyUIMessage;
}) {
  const { text: title } = await generateText({
    model: openrouter.completion("google/gemini-3-flash-preview"),
    system: titlePrompt,
    prompt: getTextFromMessage(message),
  });

  return title;
}

export function getTextFromMessage(message: MyUIMessage): string {
  return message.parts
    .filter((part) => part.type === "text")
    .map((part) => (part as { type: "text"; text: string }).text)
    .join("");
}

export const titlePrompt = `\n
    - you will generate a short title based on the first message a user begins a conversation with
    - ensure it is not more than 80 characters long
    - the title should be a summary of the user's message
    - context: the user is a security analyst using a SIEM AI assistant for threat detection and analysis
    - do not use quotes or colons`;

export function generateMessageId(): string {
  return crypto.randomUUID();
}
