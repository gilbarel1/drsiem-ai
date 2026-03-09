import { Elysia, t } from "elysia";
import { betterAuthMiddleware } from "../../lib/auth";
import { AIModel } from "./model";
import {
  deleteChatById,
  getMessagesByChatId,
  listChatsByUserId,
  saveChat,
} from "./service";
import { streamAI, streamAIEphemeral } from "./stream-text";
import type { MyUIMessage } from "../../siem-agent/types";

const ai = new Elysia()
  .use(betterAuthMiddleware)
  .get("/chats", ({ user }) => listChatsByUserId(user.id), {
    auth: true,
    response: t.Array(AIModel.ChatSelect),
  })
  .delete(
    "/chats/:id",
    ({ user, params }) => deleteChatById({ id: params.id, userId: user.id }),
    {
      auth: true,
      params: t.Object({
        id: t.String(),
      }),
      response: t.Object({
        id: t.String(),
      }),
    }
  )
  .post(
    "/chats",
    ({ user, body }) =>
      saveChat({ id: body.id, userId: user.id, title: body.title }),
    {
      auth: true,
      body: AIModel.ChatInsert,
      response: t.Array(AIModel.ChatSelect),
    }
  )
  .get(
    "/chats/:id/messages",
    ({ user, params }) =>
      getMessagesByChatId({ id: params.id, userId: user.id }),
    {
      auth: true,
      params: t.Object({
        id: t.String(),
      }),
      response: t.Array(AIModel.MessageSelect),
    }
  )
  .post(
    "/chat",
    ({ user, body }) => {
      const { message, id } = body as { message: MyUIMessage; id: string };
      return streamAI({ id, message, userId: user.id });
    },
    {
      auth: true,
    }
  )
  .post(
    "/chat/ephemeral",
    ({ user, body }) => {
      const { message } = body as { message: MyUIMessage };
      return streamAIEphemeral({ message });
    },
    {
      auth: true,
    }
  );
export default ai;
