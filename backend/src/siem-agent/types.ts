import type { InferUITools, UIMessage } from "ai";
import { ruleGenAgentTool } from "./agents/rule-gen";
import { translatorAgentTool } from "./agents/translator";

export const tools = {
  ruleGenSubAgent: ruleGenAgentTool,
  translatorSubAgent: translatorAgentTool,
};

export type MyTools = InferUITools<typeof tools>;

type titleDataPart = {
  title: string;
};
export type dataParts = {
  title: titleDataPart;
  subagentActivity: {
    agentId: string;
    agentName: string;
    event: "started" | "tool-call" | "tool-result" | "completed";
    toolName?: string;
    toolInput?: unknown;
    toolOutput?: unknown;
  };
};
export type MyUIMessage = UIMessage<never, dataParts, MyTools>;
