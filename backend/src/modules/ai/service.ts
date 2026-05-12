import db from "../../lib/drizzle";
import { desc, and, eq, inArray, SQL, gt, lt, asc, gte } from "drizzle-orm";
import { status } from "elysia";
import { AIModel } from "./model";
import { chatTable, messageTable } from "../../lib/schema";

export const listChatsByUserId = async (
  userId: string
): Promise<AIModel.ChatSelect[]> => {
  const userChats = await db
    .select({
      id: chatTable.id,
      title: chatTable.title,
      createdAt: chatTable.createdAt,
    })
    .from(chatTable)
    .where(eq(chatTable.userId, userId))
    .orderBy(desc(chatTable.createdAt));
  return userChats;
};

export async function saveChat({
  id,
  userId,
  title,
}: {
  id: string;
  userId: string;
  title: string;
}) {
  return await db
    .insert(chatTable)
    .values({
      id,
      createdAt: new Date(),
      userId,
      title,
    })
    .returning({
      id: chatTable.id,
      title: chatTable.title,
      createdAt: chatTable.createdAt,
    });
}

export async function deleteChatById({
  id,
  userId,
}: {
  id: string;
  userId: string;
}) {
  await db.delete(messageTable).where(eq(messageTable.chatId, id));
  const [chatsDeleted] = await db
    .delete(chatTable)
    .where(and(eq(chatTable.id, id), eq(chatTable.userId, userId)))
    .returning();
  if (!chatsDeleted) {
    throw status(404, `Chat with id ${id} not found`);
  }
  return chatsDeleted;
}

export async function deleteAllChatsByUserId({ userId }: { userId: string }) {
  const userChats = await db
    .select({ id: chatTable.id })
    .from(chatTable)
    .where(eq(chatTable.userId, userId));

  if (userChats.length === 0) {
    return { deletedCount: 0 };
  }

  const chatIds = userChats.map((c) => c.id);

  await db.delete(messageTable).where(inArray(messageTable.chatId, chatIds));

  const deletedChats = await db
    .delete(chatTable)
    .where(eq(chatTable.userId, userId))
    .returning();

  return { deletedCount: deletedChats.length };
}

export async function getChatsByUserId({
  id,
  limit,
  startingAfter,
  endingBefore,
}: {
  id: string;
  limit: number;
  startingAfter: string | null;
  endingBefore: string | null;
}) {
  try {
    const extendedLimit = limit + 1;

    const query = (whereCondition?: SQL<any>) =>
      db
        .select()
        .from(chatTable)
        .where(
          whereCondition
            ? and(whereCondition, eq(chatTable.userId, id))
            : eq(chatTable.userId, id)
        )
        .orderBy(desc(chatTable.createdAt))
        .limit(extendedLimit);

    let filteredChats: AIModel.ChatSelect[] = [];

    if (startingAfter) {
      const [selectedChat] = await db
        .select()
        .from(chatTable)
        .where(eq(chatTable.id, startingAfter))
        .limit(1);

      if (!selectedChat) {
        throw status(404, `Chat with id ${startingAfter} not found`);
      }

      filteredChats = await query(
        gt(chatTable.createdAt, selectedChat.createdAt)
      );
    } else if (endingBefore) {
      const [selectedChat] = await db
        .select()
        .from(chatTable)
        .where(eq(chatTable.id, endingBefore))
        .limit(1);

      if (!selectedChat) {
        throw status(404, `Chat with id ${endingBefore} not found`);
      }

      filteredChats = await query(
        lt(chatTable.createdAt, selectedChat.createdAt)
      );
    } else {
      filteredChats = await query();
    }

    const hasMore = filteredChats.length > limit;

    return {
      chats: hasMore ? filteredChats.slice(0, limit) : filteredChats,
      hasMore,
    };
  } catch (_error) {
    throw status(500, "Failed to get chats by user id");
  }
}

export async function getChatById({ id }: { id: string }) {
  const [selectedChat] = await db
    .select()
    .from(chatTable)
    .where(eq(chatTable.id, id));

  return selectedChat;
}

export async function saveMessage({
  message,
}: {
  message: typeof messageTable.$inferInsert;
}) {
  try {
    return await db
      .insert(messageTable)
      .values(message)
      .onConflictDoUpdate({
        target: [messageTable.id],
        set: {
          parts: message.parts,
        },
      });
  } catch (error) {
    console.error(`[DB] Failed to save message ${message.id} in chat ${message.chatId}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

export async function getMessagesByChatId({
  id,
  userId,
}: {
  id: string;
  userId: string;
}) {
  try {
    const chat = await db
      .select()
      .from(chatTable)
      .where(and(eq(chatTable.id, id), eq(chatTable.userId, userId)))
      .limit(1);
    if (!chat.length) {
      console.warn(`[DB] Chat ${id} not found for user ${userId}`);
      throw status(404, `Chat with id ${id} not found`);
    }
    const messages = await db
      .select({
        id: messageTable.id,
        role: messageTable.role,
        parts: messageTable.parts,
        createdAt: messageTable.createdAt,
      })
      .from(messageTable)
      .where(eq(messageTable.chatId, id))
      .orderBy(asc(messageTable.createdAt));
    return messages as AIModel.MessageSelect[];
  } catch (error) {
    console.error(`[DB] Failed to fetch messages for chat ${id}: ${error instanceof Error ? error.message : String(error)}`);
    throw status(500, "Failed to get messages by chat id");
  }
}

export async function getMessageById({ id }: { id: string }) {
  return await db.select().from(messageTable).where(eq(messageTable.id, id));
}

export async function deleteMessagesByChatIdAfterTimestamp({
  chatId,
  timestamp,
}: {
  chatId: string;
  timestamp: Date;
}) {
  const messagesToDelete = await db
    .select({ id: messageTable.id })
    .from(messageTable)
    .where(
      and(
        eq(messageTable.chatId, chatId),
        gte(messageTable.createdAt, timestamp)
      )
    );

  const messageIds = messagesToDelete.map(
    (currentMessage) => currentMessage.id
  );

  if (messageIds.length > 0) {
    return await db
      .delete(messageTable)
      .where(
        and(
          eq(messageTable.chatId, chatId),
          inArray(messageTable.id, messageIds)
        )
      );
  }
}

// export async function updateChatLastContextById({
//   chatId,
//   context,
// }: {
//   chatId: string;
//   // Store merged server-enriched usage object
//   context: AppUsage;
// }) {
//   return await db
//     .update(chatTable)
//     .set({ lastContext: context })
//     .where(eq(chatTable.id, chatId));
// }

// export async function getMessageCountByUserId({
//   id,
//   differenceInHours,
// }: {
//   id: string;
//   differenceInHours: number;
// }) {
//   const twentyFourHoursAgo = new Date(
//     Date.now() - differenceInHours * 60 * 60 * 1000
//   );

//   const [stats] = await db
//     .select({ count: count(messageTable.id) })
//     .from(messageTable)
//     .innerJoin(chatTable, eq(messageTable.chatId, chatTable.id))
//     .where(
//       and(
//         eq(chatTable.userId, id),
//         gte(messageTable.createdAt, twentyFourHoursAgo),
//         eq(messageTable.role, "user")
//       )
//     )
//     .execute();

//   return stats?.count ?? 0;
// }
