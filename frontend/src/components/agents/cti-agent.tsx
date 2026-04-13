import { cn } from "@/lib/utils";
import { SpinnerIcon } from "@phosphor-icons/react";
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
                {events.map((_event, idx) => {
                  const isLast = idx === events.length - 1;
                  const isActive = isStreaming && isLast;

                  return (
                    <ChainOfThoughtStep
                      key={idx}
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
