import Chat from "@/components/chat";
import ChatNotFound from "@/components/chat-not-found";
import { eden } from "@/lib/eden";
import { createFileRoute } from "@tanstack/react-router";
import type { MyUIMessage } from "../../../backend/src/modules/ai/model";
import { useQuery } from "@tanstack/react-query";
import { authClient } from "@/lib/auth";

export const Route = createFileRoute("/_app/chat/$chatId")({
  component: RouteComponent,
  notFoundComponent: () => <div>Chat not found</div>,
});

function RouteComponent() {
  const { chatId } = Route.useParams();
  const { data: session, isPending: isSessionPending } = authClient.useSession();
  const { data, error, isFetching } = useQuery({
    retry: 1,
    queryKey: ["chat", chatId, "messages"],
    queryFn: async () => {
      const { data, error } = await eden.chats({ id: chatId }).messages.get();
      if (error || !data) {
        console.error(`Failed to fetch messages for chat ${chatId}`);
        throw new Error(`Failed to fetch messages for chat ${chatId}`);
      }
      return data as MyUIMessage[];
    },
    enabled: !!session?.session,
  });

  // Wait for session to load before rendering anything
  if (isSessionPending) {
    return null;
  }

  // Wait for messages to load after session is ready
  if (isFetching && !data) {
    return null;
  }

  if ((data && data.length === 0) || error) return <ChatNotFound />;

  return <Chat key={chatId} chatId={chatId} initialMessages={data ?? []} />;
}
