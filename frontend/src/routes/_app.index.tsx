import Chat from "@/components/chat";
import { generateUUID } from "@/lib/utils";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

export const Route = createFileRoute("/_app/")({
  component: RouteComponent,
});

function RouteComponent() {
  const [chatId] = useState(generateUUID);
  return (
      <Chat chatId={chatId} initialMessages={[]} />
  );
}
