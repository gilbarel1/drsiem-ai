import type { InferUITools, UIMessage } from "ai";
import { ruleGenAgentTool } from "./agents/rule-gen";
import { translatorAgentTool } from "./agents/translator";
import { ttpTool } from "./agents/ttp";
import { optimizerAgentTool } from "./agents/optimizer";
import { ctiTool } from "./agents/cti";

export const tools = {
  ruleGenSubAgent: ruleGenAgentTool,
  translatorSubAgent: translatorAgentTool,
  ttpSubAgent: ttpTool,
  optimizerSubAgent: optimizerAgentTool,
  ctiSubAgent: ctiTool,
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
