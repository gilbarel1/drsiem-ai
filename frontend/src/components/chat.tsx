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
import { useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate } from "@tanstack/react-router";
import {
    DefaultChatTransport,
    lastAssistantMessageIsCompleteWithToolCalls,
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
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const chatIdRef = useRef(chatId);
  const [input, setInput] = useState("");
  const [isComposing, setIsComposing] = useState(false);
  const { messages, sendMessage, status, stop } = useChat<MyUIMessage>({
    generateId: generateUUID,
    messages: initialMessages,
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
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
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
      if (isComposing || event.nativeEvent.isComposing) {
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
    sendMessage({ text: suggestion });
  };

  return (
    <div className="relative flex size-full flex-col overflow-hidden">
      {messages.length === 0 ? (
        <ChatEmpty onSuggestionClick={handleSuggestionClick} />
      ) : (
        <Conversation>
          <ConversationContent className="px-12 max-w-5xl mx-auto">
            {messages.map((message) => (
              <Message key={message.id} from={message.role}>
                <MessageContent>
                  {message.parts.map((part, i) => {
                    switch (part.type) {
                      case "text":
                        return (
                          <MessageResponse key={`${message.id}-${i}`}>
                            {part.text}
                          </MessageResponse>
                        );
                      case "tool-ruleGenSubAgent":
                        return (
                          <RuleGenAgent
                            key={`${message.id}-${i}`}
                            part={part}
                          />
                        );
                      case "tool-translatorSubAgent":
                        return (
                          <TranslatorAgent
                            key={`${message.id}-${i}`}
                            part={part}
                          />
                        );
                      case "tool-ttpSubAgent":
                        return (
                          <TTPAgent
                            key={`${message.id}-${i}`}
                            part={part}
                          />
                        );
                      case "tool-optimizerSubAgent":
                        return (
                          <OptimizerAgent
                            key={`${message.id}-${i}`}
                            part={part}
                          />
                        );
                      case "tool-ctiSubAgent":
                        return (
                          <CTIAgent
                            key={`${message.id}-${i}`}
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
      <div className="w-full px-4 pb-3 flex flex-col items-center gap-1">
        <form onSubmit={handleSubmit} className="w-full max-w-5xl h-full">
          <InputGroup className="min-h-26 h-full">
            <InputGroupTextarea
              autoFocus={true}
              placeholder="Enter your message"
              className="disabled:cursor-default text-base min-h-22 max-h-48"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={handleKeyDown}
              onCompositionStart={() => setIsComposing(true)}
              onCompositionEnd={() => setIsComposing(false)}
              disabled={!(input.trim() || status)}
            />
            <InputGroupButton
              type="submit"
              variant="ghost"
              className="h-23 w-12 mr-1 disabled:cursor-default "
              disabled={!(input.trim() || status)}
            >
              {status === "streaming" ? (
                <SquareIcon className="size-4 animate-pulse" />
              ) : (
                <ArrowUpIcon strokeWidth={3} className="size-4 " />
              )}
            </InputGroupButton>
          </InputGroup>
        </form>
        <p className="text-xs text-muted-foreground">
          Dr. SIEM can make mistakes. Check important info.
        </p>
      </div>
    </div>
  );
}
