import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import {
    convertToModelMessages,
    createUIMessageStream,
    JsonToSseTransformStream,
    TypeValidationError,
    validateUIMessages
} from "ai";
import { status } from "elysia";
import { orchestrator } from "../../siem-agent/agents/orchestrator";
import { tools, type MyUIMessage } from "../../siem-agent/types";
import { AIModel } from "./model";
import {
    getChatById,
    getMessagesByChatId,
    saveChat,
    saveMessage,
} from "./service";
import {
    convertToUIMessages,
    generateMessageId,
    generateTitleFromUserMessage,
} from "./utils";

const openrouter = createOpenRouter({
  apiKey: process.env.OPENROUTER_API_KEY!,
});

export async function streamAI({
  id,
  message,
  userId,
}: {
  id: string;
  message: MyUIMessage;
  userId: string;
}) {
  const t0 = performance.now();

  const chat = await getChatById({ id });
  let messagesFromDb: AIModel.MessageSelect[] = [];
  let newChatTitle: string | null = null;

  if (chat) {
    if (chat.userId !== userId) {
      throw status(403, "You are not allowed to access this chat");
    }
    messagesFromDb = await getMessagesByChatId({ id, userId });
  }

  const uiMessages = [...convertToUIMessages(messagesFromDb), message];
  let validatedMessages: MyUIMessage[];
  try {
    validatedMessages = await validateUIMessages<MyUIMessage>({
      messages: uiMessages,
      tools,
    });
  } catch (error) {
    if (error instanceof TypeValidationError) {
      throw status(400, "Invalid message payload");
    }
    throw error;
  }

  const validatedUserMessage = validatedMessages.at(-1);
  if (!validatedUserMessage) {
    throw status(400, "Invalid message");
  }

  if (!chat) {
    const t2 = performance.now();
    let title = "New Chat";
    try {
      title = await generateTitleFromUserMessage({
        message: validatedUserMessage,
      });
    } catch (e) {
      console.error("Failed to generate title, using fallback:", e);
    }
    const t3 = performance.now();
    console.log(`Time for title generation: ${(t3 - t2) / 1000} seconds`);
    await saveChat({ id, userId, title });
    newChatTitle = title;
  }

  await saveMessage({
    message: {
      chatId: id,
      id: message.id,
      role: "user",
      parts: validatedUserMessage.parts,
      attachments: [],
      createdAt: new Date(),
    },
  });
  const t1 = performance.now();
  console.log(`Time for bureaucratic stuff: ${(t1 - t0) / 1000} seconds`);

  const stream = createUIMessageStream({
    execute: async ({ writer: dataStream }) => {
      if (newChatTitle) {
        dataStream.write({
          type: "data-title",
          data: { title: newChatTitle },
          transient: true,
        });
      }
      const result = await orchestrator.stream({
        messages: await convertToModelMessages(validatedMessages),
      });
      dataStream.merge(result.toUIMessageStream({ sendReasoning: true }));
      result.consumeStream();
    },

    generateId: generateMessageId,
    originalMessages: validatedMessages,
    onFinish: async ({ responseMessage }) => {
      await saveMessage({
        message: {
          id: responseMessage.id,
          role: responseMessage.role,
          parts: responseMessage.parts,
          attachments: [],
          createdAt: new Date(),
          chatId: id,
        },
      });
    },
  });
  return stream.pipeThrough(new JsonToSseTransformStream());
}
