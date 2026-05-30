import { cn } from "@/lib/utils";
import { CodeIcon, SpinnerIcon } from "@phosphor-icons/react";
import {
  AlertCircleIcon,
  BrainIcon,
  CheckCircle2Icon,
} from "lucide-react";
import { useState } from "react";
import type { AgentEvent } from "../../../../backend/src/siem-agent/utils/streamSubagent";
import {
  ChainOfThought,
  ChainOfThoughtContent,
  ChainOfThoughtHeader,
  ChainOfThoughtStep,
} from "../ai-elements/chain-of-thoughts";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";

interface TranslatorAgentProps {
  part: {
    state: string;
    input?: Record<string, unknown>;
    output?: { status: string; events?: AgentEvent[] };
    preliminary?: boolean;
    errorText?: string;
  };
}

function ExpandableCode({
  code,
  className,
}: {
  code: string;
  className?: string;
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const lines = code.trim().split("\n").length;
  const isLong = lines > 5;

  return (
    <div
      className={cn(
        className,
        "relative transition-all duration-200",
        isLong && !isExpanded && "max-h-32 overflow-hidden"
      )}
    >
      {code}
      {isLong && (
        <div
          className={cn(
            "absolute bottom-0 left-0 right-0 h-10 flex items-end justify-end px-2 pb-1.5 bg-linear-to-t from-background/40 via-background/20 to-transparent",
            isExpanded && "relative h-auto pt-1 pb-0 px-0 bg-none"
          )}
        >
          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="text-[10px] text-muted-foreground hover:text-foreground flex items-center gap-1 underline underline-offset-2 transition-colors font-sans"
          >
            {isExpanded ? "Show less" : `Show more (${lines} lines)`}
          </button>
        </div>
      )}
    </div>
  );
}

function ToolContent({ event }: { event: AgentEvent & { type: "tool" } }) {
  const toolName = event.toolName;

  // Render translateSigmaToSplunk tool
  if (toolName === "translateSigmaToSplunk") {
    const input = event.input as { rule?: string };
    const output = event.output as
      | { splunk?: string; error?: string }
      | undefined;

    return (
      <div className="space-y-4 mt-2">
        {/* Input - Sigma Rule */}
        {input.rule && (
          <div className="space-y-1.5">
            <span className="text-muted-foreground text-xs font-medium">
              Source Sigma Rule:
            </span>
            <ExpandableCode
              code={input.rule}
              className="bg-muted/50 rounded-md p-2 text-[10px] font-mono whitespace-pre-wrap overflow-x-auto border"
            />
          </div>
        )}

        {/* Output - Splunk SPL */}
        {output?.splunk && (
          <div className="space-y-1.5">
            <span className="text-emerald-500 text-xs font-medium flex items-center gap-1">
              <CheckCircle2Icon className="h-3 w-3" />
              Translated Splunk SPL:
            </span>
            <ExpandableCode
              code={output.splunk}
              className="bg-emerald-500/5 text-emerald-600 rounded-md p-2 text-[10px] font-mono whitespace-pre-wrap overflow-x-auto border border-emerald-500/20"
            />
          </div>
        )}

        {/* Error - Translation Failed */}
        {output?.error && (
          <div className="space-y-1.5">
            <span className="text-amber-500 text-xs font-medium flex items-center gap-1">
              <AlertCircleIcon className="h-3 w-3" />
              Translation tool failed, falling back to LLM knowledge:
            </span>
            <ExpandableCode
              code={output.error}
              className="bg-amber-500/5 text-amber-600 rounded-md p-2 text-[10px] font-mono whitespace-pre-wrap overflow-x-auto border border-amber-500/20"
            />
          </div>
        )}
      </div>
    );
  }

  if (toolName === "translateSigmaToQRadar") {
    const input = event.input as { rule?: string };
    const output = event.output as
      | { aql?: string; error?: string }
      | undefined;

    return (
      <div className="space-y-4 mt-2">
        {/* Input - Sigma Rule */}
        {input.rule && (
          <div className="space-y-1.5">
            <span className="text-muted-foreground text-xs font-medium">
              Source Sigma Rule:
            </span>
            <ExpandableCode
              code={input.rule}
              className="bg-muted/50 rounded-md p-2 text-[10px] font-mono whitespace-pre-wrap overflow-x-auto border"
            />
          </div>
        )}

        {/* Output - QRadar AQL */}
        {output?.aql && (
          <div className="space-y-1.5">
            <span className="text-emerald-500 text-xs font-medium flex items-center gap-1">
              <CheckCircle2Icon className="h-3 w-3" />
              Translated QRadar AQL:
            </span>
            <ExpandableCode
              code={output.aql}
              className="bg-emerald-500/5 text-emerald-600 rounded-md p-2 text-[10px] font-mono whitespace-pre-wrap overflow-x-auto border border-emerald-500/20"
            />
          </div>
        )}

        {/* Error - Translation Failed */}
        {output?.error && (
          <div className="space-y-1.5">
            <span className="text-amber-500 text-xs font-medium flex items-center gap-1">
              <AlertCircleIcon className="h-3 w-3" />
              Translation tool failed, falling back to LLM knowledge:
            </span>
            <ExpandableCode
              code={output.error}
              className="bg-amber-500/5 text-amber-600 rounded-md p-2 text-[10px] font-mono whitespace-pre-wrap overflow-x-auto border border-amber-500/20"
            />
          </div>
        )}
      </div>
    );
  }


  // Render parseSplunkRule tool
  if (toolName === "parseSplunkRule") {
    const input = event.input as { spl?: string };
    const rawOutput = event.output as string | undefined;

    let parsed: { ok?: boolean; search?: string; pipes?: string[]; ast?: unknown; errors?: string[] } | null = null;
    if (rawOutput) {
      try { parsed = JSON.parse(rawOutput); } catch { /* leave null */ }
    }

    return (
      <div className="space-y-4 mt-2">
        {/* Input - Splunk SPL */}
        {input.spl && (
          <div className="space-y-1.5">
            <span className="text-muted-foreground text-xs font-medium">
              Source Splunk SPL:
            </span>
            <ExpandableCode
              code={input.spl}
              className="bg-muted/50 rounded-md p-2 text-[10px] font-mono whitespace-pre-wrap overflow-x-auto border"
            />
          </div>
        )}

        {/* Output - Parsed AST */}
        {parsed?.ok && (
          <>
            {parsed.search && (
              <div className="space-y-1.5">
                <span className="text-emerald-500 text-xs font-medium flex items-center gap-1">
                  <CheckCircle2Icon className="h-3 w-3" />
                  Parsed Search Expression:
                </span>
                <ExpandableCode
                  code={parsed.search}
                  className="bg-emerald-500/5 text-emerald-600 rounded-md p-2 text-[10px] font-mono whitespace-pre-wrap overflow-x-auto border border-emerald-500/20"
                />
              </div>
            )}
            {parsed.pipes && parsed.pipes.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-muted-foreground text-xs font-medium">
                  Pipe Commands ({parsed.pipes.length}):
                </span>
                <ExpandableCode
                  code={parsed.pipes.join("\n| ")}
                  className="bg-muted/50 rounded-md p-2 text-[10px] font-mono whitespace-pre-wrap overflow-x-auto border"
                />
              </div>
            )}
            {parsed.ast && (
              <div className="space-y-1.5">
                <span className="text-muted-foreground text-xs font-medium">
                  Detection AST:
                </span>
                <ExpandableCode
                  code={JSON.stringify(parsed.ast, null, 2)}
                  className="bg-muted/50 rounded-md p-2 text-[10px] font-mono whitespace-pre-wrap overflow-x-auto border"
                />
              </div>
            )}
          </>
        )}

        {/* Errors */}
        {parsed?.errors && parsed.errors.length > 0 && (
          <div className="space-y-1.5">
            <span className="text-amber-500 text-xs font-medium flex items-center gap-1">
              <AlertCircleIcon className="h-3 w-3" />
              Parse errors:
            </span>
            <ExpandableCode
              code={parsed.errors.join("\n")}
              className="bg-amber-500/5 text-amber-600 rounded-md p-2 text-[10px] font-mono whitespace-pre-wrap overflow-x-auto border border-amber-500/20"
            />
          </div>
        )}
      </div>
    );
  }

  // Fallback for unknown tools
  return (
    <div className="text-xs space-y-1 opacity-70 mt-2">
      <div>
        Input: <span className="font-mono">{JSON.stringify(event.input)}</span>
      </div>
      {event.output !== undefined && (
        <div>
          Output:{" "}
          <span className="font-mono">{JSON.stringify(event.output as unknown)}</span>
        </div>
      )}
    </div>
  );
}

export function TranslatorAgent({ part }: TranslatorAgentProps) {
  switch (part.state) {
    case "input-streaming":
    case "input-available":
      return (
        <Card className="w-full gap-3 ring-0 shadow-none overflow-hidden">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <SpinnerIcon className="w-4 animate-spin" />
              <span className="text-sm font-medium">
                Translator Agent Initializing...
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="pb-3 w-[80%]">
            <div className="text-xs text-muted-foreground italic">
              "{part.input?.['prompt'] as string | undefined}"
            </div>
          </CardContent>
        </Card>
      );

    case "output-available": {
      const output = part.output;
      const isStreaming = part.preliminary;
      const events = output?.events || [];

      return (
        <Card
          className={cn(
            "w-full ring-0 shadow-none py-2 overflow-hidden",
          )}
        >
          <CardContent className="p-0 ">
            <ChainOfThought defaultOpen={true} className="border rounded-md">
              <ChainOfThoughtHeader className="px-4 h-12">
                <div className="flex items-center gap-2">
                  {isStreaming ? (
                    <SpinnerIcon className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2Icon className="h-4 w-4 text-emerald-500" />
                  )}
                  <span className="font-semibold text-sm">
                    Translator Agent{" "}
                    {isStreaming ? "is thinking..." : "has finished"}
                  </span>
                </div>
              </ChainOfThoughtHeader>
              <ChainOfThoughtContent className="px-4 py-3 space-y-4">
                {events.map((event, idx) => {
                  const isLast = idx === events.length - 1;
                  const isActive = isStreaming && isLast;
                  const eventKey =
                    event.type === "tool"
                      ? `tool-${event.toolCallId}`
                      : `text-${event.text.slice(0, 8)}`;

                  if (event.type === "text") {
                    return (
                      <ChainOfThoughtStep
                        key={eventKey}
                        icon={BrainIcon}
                        label={
                          <span
                            className={cn(
                              "italic text-muted-foreground",
                              isActive && "animate-pulse"
                            )}
                          >
                            {isActive
                              ? "Agent is thinking..."
                              : "Reasoning complete"}
                          </span>
                        }
                        status={isActive ? "active" : "complete"}
                      />
                    );
                  } else {
                    // Tool event
                    const isToolActive = event.status === "pending";
                    const isError = event.output && (event.output as any).error;

                    return (
                      <ChainOfThoughtStep
                        key={eventKey}
                        icon={(props) =>
                          isError ? (
                            <AlertCircleIcon
                              {...props}
                              className={cn(props.className, "text-amber-500")}
                            />
                          ) : (
                            <CodeIcon
                              {...props}
                              className={cn(
                                props.className,
                                isToolActive && "animate-orbit"
                              )}
                            />
                          )
                        }
                        label={
                          event.toolName === "translateSigmaToSplunk"
                            ? "Translating Sigma to Splunk"
                            : event.toolName === "parseSplunkRule"
                            ? "Parsing Splunk SPL to Sigma"
                            : event.toolName === "translateSigmaToQRadar"
                            ? "Translating Sigma to QRadar"
                            : "Unknown tool"
                        }
                        status={isToolActive ? "active" : "complete"}
                        collapsible
                      >
                        <ToolContent event={event} />
                      </ChainOfThoughtStep>
                    );
                  }
                })}
              </ChainOfThoughtContent>
            </ChainOfThought>
          </CardContent>
        </Card>
      );
    }

    case "output-error":
      return (
        <Card className="my-3 border-red-200 bg-red-50/50">
          <CardHeader className="py-3">
            <CardTitle className="flex items-center gap-2 text-red-600">
              <AlertCircleIcon className="h-4 w-4" />
              <span className="text-sm font-medium">Translator Agent Error</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="pb-3 text-xs text-red-600">
            {part.errorText}
          </CardContent>
        </Card>
      );

    default:
      return null;
  }
}

