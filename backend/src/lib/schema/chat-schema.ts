import {
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
  json,
} from "drizzle-orm/pg-core";
import { user } from "./auth-schema";
export const chatTable = pgTable("chats", {
  id: uuid("id").primaryKey().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  title: text("title").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id),
});

export const messageTable = pgTable("messages", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  chatId: uuid("chatId")
    .notNull()
    .references(() => chatTable.id),
  role: varchar("role").notNull(),
  parts: json("parts").notNull(),
  attachments: json("attachments").notNull(),
  createdAt: timestamp("createdAt").notNull(),
});
