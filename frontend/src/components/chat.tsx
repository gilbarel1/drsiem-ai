import {
    Conversation,
    ConversationContent,
    ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import {
    Message,
    MessageContent,
    MessageResponse,
} from "@/components/ai-elements/message";
import ChatEmpty from "@/components/chat-empty";
import {
    InputGroup,
    InputGroupButton,
    InputGroupTextarea,
} from "@/components/ui/input-group";
import { authClient } from "@/lib/auth";
import { generateUUID } from "@/lib/utils";
import { useChat } from "@ai-sdk/react";
import { ArrowUpIcon, SquareIcon } from "@phosphor-icons/react";
import { SidebarTrigger, useSidebar } from "@/components/ui/sidebar";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate } from "@tanstack/react-router";
import {
    DefaultChatTransport,
} from "ai";
import { type FormEvent, type KeyboardEvent, useRef, useState } from "react";
import type { MyUIMessage } from "../../../backend/src/siem-agent/types";
import { CTIAgent } from "./agents/cti-agent";
import { OptimizerAgent } from "./agents/optimizer-agent";
import { RuleGenAgent } from "./agents/rule-gen-agent";
import { TranslatorAgent } from "./agents/translator-agent";
import { TTPAgent } from "./agents/ttp-agent";

export default function Chat({
  chatId,
  initialMessages,
}: {
  chatId: string;
  initialMessages: MyUIMessage[];
}) {
  const { data } = authClient.useSession();
  const { isMobile } = useSidebar();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const chatIdRef = useRef(chatId);
  const [input, setInput] = useState("");
  const isComposingRef = useRef(false);
  const { messages: _messages, sendMessage, status, stop } = useChat({
    generateId: generateUUID,
    messages: initialMessages as any,
    transport: new DefaultChatTransport({
      api: import.meta.env.VITE_BACKEND_URL! + "/chat",
      credentials: "include",
      prepareSendMessagesRequest: (request) => {
        return {
          body: {
            id: chatIdRef.current,
            message: request.messages.at(-1),
          },
        };
      },
    }),
    onFinish: async ({ finishReason, isAbort, isDisconnect, isError }) => {
      console.log("[useChat onFinish] finishReason:", finishReason);
      if (
        finishReason !== "stop" ||
        isAbort ||
        isDisconnect ||
        isError
      ) {
        return;
      }
      await queryClient.invalidateQueries({ queryKey: ["chats"] });
      await queryClient.invalidateQueries({
        queryKey: ["chat", chatIdRef.current, "messages"],
      });
      if (pathname === "/") {
        navigate({
          to: "/chat/$chatId",
          params: { chatId: chatIdRef.current },
          replace: true,
        });
      }
    },
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const messages = _messages as unknown as MyUIMessage[];

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    if (!data?.session) {
      navigate({
        to: "/login",
      });
    }
    if (status === "streaming") {
      stop();
      return;
    }
    event.preventDefault();
    sendMessage({ text: input });
    setInput("");
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter") {
      if (isComposingRef.current || event.nativeEvent.isComposing) {
        return;
      }
      if (event.shiftKey) {
        return;
      }
      event.preventDefault();

      // Check if the submit button is disabled before submitting
      const form = event.currentTarget.form;
      const submitButton = form?.querySelector(
        'button[type="submit"]'
      ) as HTMLButtonElement | null;
      if (submitButton?.disabled) {
        return;
      }

      form?.requestSubmit();
    }
  };

  const handleSuggestionClick = (suggestion: string) => {
    if (!data?.session) {
      navigate({
        to: "/login",
      });
      return;
    }
    setInput(suggestion);
  };

  return (
    <div className="relative flex size-full flex-col overflow-hidden">
      {isMobile && (
        <div className="flex items-center gap-2 px-2 py-2 border-b shrink-0">
          <SidebarTrigger />
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-base tracking-tight">Dr. SIEM</span>
          </div>
        </div>
      )}
      {messages.length === 0 ? (
        <ChatEmpty onSuggestionClick={handleSuggestionClick} />
      ) : (
        <Conversation>
          <ConversationContent className="px-12 max-w-5xl mx-auto">
            {messages.map((message) => (
              <Message key={message.id} from={message.role}>
                <MessageContent>
                  {message.parts.map((part) => {
                    switch (part.type) {
                      case "text":
                        return (
                          <MessageResponse key={`${message.id}-text-${part.text.slice(0, 16)}`}>
                            {part.text}
                          </MessageResponse>
                        );
                      case "tool-ruleGenSubAgent":
                        return (
                          <RuleGenAgent
                            key={part.toolCallId}
                            part={part}
                          />
                        );
                      case "tool-translatorSubAgent":
                        return (
                          <TranslatorAgent
                            key={part.toolCallId}
                            part={part}
                          />
                        );
                      case "tool-ttpSubAgent":
                        return (
                          <TTPAgent
                            key={part.toolCallId}
                            part={part}
                          />
                        );
                      case "tool-optimizerSubAgent":
                        return (
                          <OptimizerAgent
                            key={part.toolCallId}
                            part={part}
                          />
                        );
                      case "tool-ctiSubAgent":
                        return (
                          <CTIAgent
                            key={part.toolCallId}
                            part={part}
                          />
                        );

                    default:
                      return null;
                    }
                  })}
                </MessageContent>
              </Message>
            ))}
            {(status === "submitted" && messages.length === 1) && (
              <Message from="assistant">
                <MessageContent>
                  <div className="flex items-center justify-center text-md gap-1 text-muted-foreground">
                    <span className="animate-bounce">•</span>
                    <span className="animate-bounce delay-100">•</span>
                    <span className="animate-bounce delay-200">•</span>
                  </div>
                </MessageContent>
              </Message>
            )}
          </ConversationContent>
          <ConversationScrollButton />
        </Conversation>
      )}
      <div className="w-full px-4 pb-7 flex flex-col items-center gap-2">
        <form onSubmit={handleSubmit} className="w-full max-w-5xl h-full">
          <InputGroup className="min-h-14 h-full rounded-full border-border/60 bg-muted/40 dark:bg-input/40 px-2 shadow-lg shadow-black/5 backdrop-blur-sm transition-all duration-200 hover:border-border has-[[data-slot=input-group-control]:focus-visible]:shadow-xl has-[[data-slot=input-group-control]:focus-visible]:ring-2 has-[[data-slot=input-group-control]:focus-visible]:ring-ring/30 items-center">
            <InputGroupTextarea
              autoFocus={true}
              placeholder="How can I help you today?"
              className="disabled:cursor-default text-base md:text-base min-h-10 max-h-40 px-4 py-2.5 placeholder:text-muted-foreground/99"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={handleKeyDown}
              onCompositionStart={() => { isComposingRef.current = true; }}
              onCompositionEnd={() => { isComposingRef.current = false; }}
              disabled={!(input.trim() || status)}
            />
            <InputGroupButton
              type="submit"
              variant="default"
              className="size-9 rounded-full p-0 mr-1 shrink-0 bg-foreground text-background hover:bg-foreground/90 disabled:bg-muted-foreground/30 disabled:text-background/70 disabled:cursor-default shadow-sm transition-all"
              disabled={!input.trim() && status !== "streaming"}
            >
              {status === "streaming" ? (
                <SquareIcon weight="fill" className="size-4 animate-pulse" />
              ) : (
                <ArrowUpIcon weight="bold" className="size-4" />
              )}
            </InputGroupButton>
          </InputGroup>
        </form>
        <p className="text-xs text-muted-foreground/70">
          Dr. SIEM can make mistakes. Check important info.
        </p>
      </div>
    </div>
  );
}
