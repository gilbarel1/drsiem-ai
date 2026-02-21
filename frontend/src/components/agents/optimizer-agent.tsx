import { cn } from "@/lib/utils";
import { SpinnerIcon } from "@phosphor-icons/react";
import { AlertCircleIcon, ScaleIcon } from "lucide-react";
import type { AgentEvent } from "../../../../backend/src/siem-agent/utils/streamSubagent";
import {
    ChainOfThought,
    ChainOfThoughtContent,
    ChainOfThoughtHeader,
} from "../ai-elements/chain-of-thoughts";
import { MessageResponse } from "../ai-elements/message";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";

interface OptimizerAgentProps {
    part: {
        state: string;
        input?: { ruleA?: string; ruleB?: string; ruleFormat?: string };
        output?: { status: string; events?: AgentEvent[] };
        preliminary?: boolean;
        errorText?: string;
    };
}

export function OptimizerAgent({ part }: OptimizerAgentProps) {
    switch (part.state) {
        case "input-streaming":
        case "input-available":
            return (
                <Card className="w-full gap-3 ring-0 shadow-none overflow-hidden">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <SpinnerIcon className="w-4 animate-spin" />
                            <span className="text-sm font-medium">
                                Optimizer Agent Initializing...
                            </span>
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="pb-3">
                        <div className="text-xs text-muted-foreground">
                            {part.input?.ruleFormat
                                ? `Preparing to compare ${part.input.ruleFormat} rules...`
                                : "Preparing rule comparison..."}
                        </div>
                    </CardContent>
                </Card>
            );

        case "output-available": {
            const output = part.output;
            const isStreaming = part.preliminary;
            const events = output?.events ?? [];

            // Concatenate all text events into a single markdown string.
            // The optimizer pipeline produces no tool-call events — all output
            // is structured markdown text from each stage.
            const markdownContent = events
                .filter((e): e is AgentEvent & { type: "text" } => e.type === "text")
                .map((e) => e.text)
                .join("");

            return (
                <Card className={cn("w-full ring-0 shadow-none py-2 overflow-hidden")}>
                    <CardContent className="p-0">
                        <ChainOfThought defaultOpen={true} className="border rounded-md">
                            <ChainOfThoughtHeader className="px-4 h-12">
                                <div className="flex items-center gap-2">
                                    {isStreaming ? (
                                        <SpinnerIcon className="h-4 w-4 animate-spin" />
                                    ) : (
                                        <ScaleIcon className="h-4 w-4 text-emerald-500" />
                                    )}
                                    <span className="font-semibold text-sm">
                                        Optimizer Agent{" "}
                                        {isStreaming ? "is analyzing..." : "has finished"}
                                    </span>
                                    {part.input?.ruleFormat && (
                                        <span className="ml-auto text-xs text-muted-foreground font-normal">
                                            {part.input.ruleFormat}
                                        </span>
                                    )}
                                </div>
                            </ChainOfThoughtHeader>
                            <ChainOfThoughtContent className="px-4 py-3">
                                <MessageResponse>{markdownContent}</MessageResponse>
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
                            <span className="text-sm font-medium">Optimizer Error</span>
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
