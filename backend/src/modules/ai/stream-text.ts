
import {
  convertToModelMessages,
  createUIMessageStream,
  type InferUIMessageChunk,
  JsonToSseTransformStream,
  TypeValidationError,
  validateUIMessages,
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

type MyUIMessageChunk = InferUIMessageChunk<MyUIMessage>;

export async function streamAI({
  id,
  message,
  userId,
}: {
  id: string;
  message: MyUIMessage;
  userId: string;
}) {
  console.log(`[STREAM] Handling chat request (chatId: ${id})`);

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
    let title = "New Chat";
    try {
      title = await generateTitleFromUserMessage({
        message: validatedUserMessage,
      });
    } catch (e) {
      console.warn(`[STREAM] Title generation failed, using fallback "New Chat": ${e instanceof Error ? e.message : String(e)}`);
    }
    await saveChat({ id, userId, title });
    newChatTitle = title;
    console.log(`[STREAM] New chat created: "${title}"`);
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
      dataStream.merge(
        result
          .toUIMessageStream<MyUIMessage>({ sendReasoning: true })
          .pipeThrough(
            new TransformStream<MyUIMessageChunk, MyUIMessageChunk>({
              transform(chunk, controller) {
                if (
                  chunk &&
                  typeof chunk === "object" &&
                  (chunk as { type?: string }).type === "tool-output-available" &&
                  "providerMetadata" in chunk
                ) {
                  const { providerMetadata: _drop, ...rest } = chunk as Record<
                    string,
                    unknown
                  >;
                  controller.enqueue(rest as MyUIMessageChunk);
                  return;
                }
                controller.enqueue(chunk);
              },
            })
          )
      );
      await result.consumeStream();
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

/**
 * Ephemeral variant used by the test runner.
 * Runs the full orchestrator pipeline but never touches the database –
 * no chat record, no message records, no side-effects on the app.
 */
export async function streamAIEphemeral({
  message,
}: {
  message: MyUIMessage;
}) {
  console.log("[STREAM] Handling ephemeral request (test runner)");
  const uiMessages = [message];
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

  const stream = createUIMessageStream({
    execute: async ({ writer: dataStream }) => {
      const result = await orchestrator.stream({
        messages: await convertToModelMessages(validatedMessages),
      });
      dataStream.merge(
        result
          .toUIMessageStream<MyUIMessage>({ sendReasoning: true })
          .pipeThrough(
            new TransformStream<MyUIMessageChunk, MyUIMessageChunk>({
              transform(chunk, controller) {
                if (
                  chunk &&
                  typeof chunk === "object" &&
                  (chunk as { type?: string }).type === "tool-output-available" &&
                  "providerMetadata" in chunk
                ) {
                  const { providerMetadata: _drop, ...rest } = chunk as Record<
                    string,
                    unknown
                  >;
                  controller.enqueue(rest as MyUIMessageChunk);
                  return;
                }
                controller.enqueue(chunk);
              },
            })
          )
      );
      await result.consumeStream();
    },
    generateId: generateMessageId,
    originalMessages: validatedMessages,
    onFinish: async () => {
      // Ephemeral – nothing is persisted
    },
  });
  return stream.pipeThrough(new JsonToSseTransformStream());
}
