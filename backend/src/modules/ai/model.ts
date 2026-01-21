import type { UIMessage, InferUITools } from "ai";
import { createInsertSchema, createSelectSchema } from "drizzle-typebox";
import { t } from "elysia";
import { chatTable, messageTable } from "../../lib/schema";

export namespace AIModel {
  const ChatInsertSchema = createInsertSchema(chatTable);
  export const ChatInsert = t.Omit(ChatInsertSchema, ["userId", "createdAt"]);
  export type ChatInsert = typeof ChatInsert.static;

  const ChatSelectSchema = createSelectSchema(chatTable);
  export const ChatSelect = t.Omit(ChatSelectSchema, ["userId"]);
  export type ChatSelect = typeof ChatSelect.static;

  const MessageInsertSchema = createInsertSchema(messageTable);
  export const MessageInsert = t.Omit(MessageInsertSchema, [
    "attachments",
    "createdAt",
  ]);
  export type MessageInsert = typeof MessageInsert.static;

  const MessageSelectSchema = createSelectSchema(messageTable);
  export const MessageSelect = t.Omit(MessageSelectSchema, [
    "attachments",
    "chatId",
  ]);
  export type MessageSelect = typeof MessageSelect.static;
}
