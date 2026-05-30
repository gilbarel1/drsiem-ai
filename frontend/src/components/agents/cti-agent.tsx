import { cn } from "@/lib/utils";
import { GlobeIcon, SpinnerIcon } from "@phosphor-icons/react";
import {
    AlertCircleIcon,
    BrainIcon,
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

interface CTIAgentProps {
  part: {
    state: string;
    input?: { prompt?: string };
    output?: { status: string; events?: AgentEvent[] };
    preliminary?: boolean;
    errorText?: string;
  };
}

function ToolContent({ event }: { event: AgentEvent & { type: "tool" } }) {
  if (event.toolName === "fetchCtiUrl") {
    const input = event.input as { urls?: string[] };
    const output = event.output as
      | Array<{
          url: string;
          ok: boolean;
          title?: string;
          error?: string;
          truncated?: boolean;
        }>
      | undefined;

    return (
      <div className="space-y-2 mt-2">
        {input.urls && input.urls.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-muted-foreground text-xs">Fetching:</span>
            <ChainOfThoughtSearchResults>
              {input.urls.map((url) => (
                <ChainOfThoughtSearchResult key={url}>
                  {url}
                </ChainOfThoughtSearchResult>
              ))}
            </ChainOfThoughtSearchResults>
          </div>
        )}

        {output && output.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-muted-foreground text-xs">Retrieved:</span>
            <ChainOfThoughtSearchResults>
              {output.map((page) => (
                <ChainOfThoughtSearchResult
                  key={page.url}
                  className={cn(
                    page.ok
                      ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                      : "bg-red-500/10 text-red-500 border-red-500/20"
                  )}
                >
                  {page.ok
                    ? page.title || page.url
                    : `${page.url} — ${page.error ?? "failed"}`}
                </ChainOfThoughtSearchResult>
              ))}
            </ChainOfThoughtSearchResults>
          </div>
        )}
      </div>
    );
  }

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

export function CTIAgent({ part }: CTIAgentProps) {
  switch (part.state) {
    case "input-streaming":
    case "input-available":
      return (
        <Card className="w-full gap-3 ring-0 shadow-none overflow-hidden">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <SpinnerIcon className="w-4 animate-spin" />
              <span className="text-sm font-medium">
                CTI Analyst Agent Initializing...
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="pb-3 w-[80%]">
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
        <Card className={cn("w-full ring-0 shadow-none py-2 overflow-hidden")}>
          <CardContent className="p-0">
            <ChainOfThought defaultOpen={true} className="border rounded-md">
              <ChainOfThoughtHeader className="px-4 h-12">
                <div className="flex items-center gap-2">
                  {isStreaming ? (
                    <SpinnerIcon className="h-4 w-4 animate-spin" />
                  ) : (
                    <ShieldCheckIcon className="h-4 w-4 text-emerald-500" />
                  )}
                  <span className="font-semibold text-sm">
                    CTI Analyst Agent{" "}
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
                              ? "Analyzing threat intelligence..."
                              : "Analysis complete"}
                          </span>
                        }
                        status={isActive ? "active" : "complete"}
                      />
                    );
                  }

                  const isToolActive =
                    event.status === "pending" && isStreaming;
                  return (
                    <ChainOfThoughtStep
                      key={eventKey}
                      icon={(props) => (
                        <GlobeIcon
                          {...props}
                          className={cn(
                            props.className,
                            isToolActive && "animate-orbit"
                          )}
                        />
                      )}
                      label={
                        event.toolName === "fetchCtiUrl"
                          ? "Fetching threat intel from URL(s)"
                          : `Using ${event.toolName}`
                      }
                      status={isToolActive ? "active" : "complete"}
                      collapsible
                    >
                      <ToolContent event={event} />
                    </ChainOfThoughtStep>
                  );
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
              <span className="text-sm font-medium">CTI Analyst Error</span>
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
