import { cn } from "@/lib/utils";
import { MagnifyingGlassIcon, SpinnerIcon } from "@phosphor-icons/react";
import {
  AlertCircleIcon,
  BrainIcon,
  CheckCircle2Icon,
  ShieldCheckIcon,
} from "lucide-react";
import type { AgentEvent } from "../../../../backend/src/siem-agent/utils/streamSubagent";
import {
  ChainOfThought,
  ChainOfThoughtContent,
  ChainOfThoughtHeader,
  ChainOfThoughtSearchResult,
  ChainOfThoughtSearchResults,
  ChainOfThoughtStep,
} from "../ai-elements/chain-of-thoughts";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";

interface RuleGenAgentProps {
  part: {
    state: string;
    input?: { prompt?: string };
    output?: { status: string; events?: AgentEvent[] };
    preliminary?: boolean;
    errorText?: string;
  };
}

function ToolContent({ event }: { event: AgentEvent & { type: "tool" } }) {
  const toolName = event.toolName;

  if (toolName === "validateSigmaRule") {
    return null;
  }

  // Render getTechnique tool
  if (toolName === "getTechnique") {
    const input = event.input as { keywords?: string[] };
    const output = event.output as
      | Array<{
          id: string;
          name: string;
          description: string;
          distance: number;
        }>
      | undefined;

    return (
      <div className="space-y-2 mt-2">
        {/* Input - Keywords as badges */}
        {input.keywords && input.keywords.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-muted-foreground text-xs">
              Searching for:
            </span>
            <ChainOfThoughtSearchResults>
              {input.keywords.map((keyword) => (
                <ChainOfThoughtSearchResult key={keyword}>
                  {keyword}
                </ChainOfThoughtSearchResult>
              ))}
            </ChainOfThoughtSearchResults>
          </div>
        )}

        {/* Output - Technique names */}
        {output && output.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-muted-foreground text-xs">Found:</span>
            <ChainOfThoughtSearchResults>
              {output.map((technique) => (
                <ChainOfThoughtSearchResult
                  key={technique.id}
                  className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                >
                  {technique.id}: {technique.name}
                </ChainOfThoughtSearchResult>
              ))}
            </ChainOfThoughtSearchResults>
          </div>
        )}
      </div>
    );
  }

  // Render getMitigationByTechniqueId tool
  if (toolName === "getMitigationByTechniqueId") {
    const input = event.input as { techniqueId?: string };
    const output = event.output as
      | Array<{ id: string; name: string; description: string }>
      | { error: string }
      | undefined;

    return (
      <div className="space-y-2 mt-2">
        {/* Input - Technique ID as badge */}
        {input.techniqueId && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-muted-foreground text-xs">
              Mitigations for:
            </span>
            <ChainOfThoughtSearchResult>
              {input.techniqueId}
            </ChainOfThoughtSearchResult>
          </div>
        )}

        {/* Output - Mitigation names */}
        {output && (
          <div className="flex flex-wrap items-center gap-1.5">
            {Array.isArray(output) ? (
              <>
                <span className="text-muted-foreground text-xs">Found:</span>
                <ChainOfThoughtSearchResults>
                  {output.map((mitigation) => (
                    <li key={mitigation.id} className="list-none">
                      <ChainOfThoughtSearchResult className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20">
                        {mitigation.id}: {mitigation.name}
                      </ChainOfThoughtSearchResult>
                    </li>
                  ))}
                </ChainOfThoughtSearchResults>
              </>
            ) : (
              <span className="text-destructive text-xs">{output.error}</span>
            )}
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
      {!!event.output && (
        <div>
          Output:{" "}
          <span className="font-mono">{JSON.stringify(event.output)}</span>
        </div>
      )}
    </div>
  );
}

export function RuleGenAgent({ part }: RuleGenAgentProps) {
  switch (part.state) {
    case "input-streaming":
    case "input-available":
      return (
        <Card className="w-full gap-3 ring-0 shadow-none overflow-hidden">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <SpinnerIcon className="w-4 animate-spin" />
            <span className="text-sm font-medium">
              Rule Generator Agent Initializing...
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="pb-3 w-[80%]" >
          <div className="text-xs text-muted-foreground italic">
            "{part.input?.prompt}"
          </div>
        </CardContent>
      </Card>
      );

    case "output-available": {
      const output = part.output;
      const isStreaming = part.preliminary;
      const rawEvents = output?.events || [];

      // Deduplicate tool events with the same toolName + input.
      // When the agent calls the same tool with identical arguments multiple times,
      // only show it once – preferring the 'complete' version over 'pending'.
      const events = rawEvents.reduce<typeof rawEvents>((acc, event) => {
        if (event.type !== "tool") {
          acc.push(event);
          return acc;
        }
        const key = `${event.toolName}:${JSON.stringify(event.input)}`;
        const existingIdx = acc.findIndex(
          (e) =>
            e.type === "tool" &&
            `${e.toolName}:${JSON.stringify(e.input)}` === key
        );
        if (existingIdx === -1) {
          acc.push(event);
        } else {
          // Upgrade to the more complete version
          const existing = acc[existingIdx];
          if (
            existing.type === "tool" &&
            event.status === "complete" &&
            existing.status === "pending"
          ) {
            acc[existingIdx] = event;
          }
        }
        return acc;
      }, []);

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
                    Rule Generator Agent{" "}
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
                    const isToolActive = event.status === "pending" && isStreaming;
                    return (
                      <ChainOfThoughtStep
                        key={eventKey}
                        icon={(props) =>
                          event.toolName === "validateSigmaRule" ? (
                            <ShieldCheckIcon
                              {...props}
                              className={cn(
                                props.className,
                                isToolActive && "animate-pulse"
                              )}
                            />
                          ) : (
                            <MagnifyingGlassIcon
                              {...props}
                              className={cn(
                                props.className,
                                isToolActive && "animate-orbit"
                              )}
                            />
                          )
                        }
                        label={
                          event.toolName === "getTechnique"
                            ? "Searching for techniques"
                            : event.toolName === "getMitigationByTechniqueId"
                            ? "Searching for mitigations"
                            : event.toolName === "validateSigmaRule"
                            ? "Validating Sigma rule"
                            : "Using unknown tool"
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
              <span className="text-sm font-medium">Rule Generator Error</span>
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
