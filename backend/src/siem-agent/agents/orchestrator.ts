// Disable AI SDK warnings
globalThis.AI_SDK_LOG_WARNINGS = false;

import { openrouter } from "@openrouter/ai-sdk-provider";
import { ToolLoopAgent } from "ai";
import { ruleGenAgentTool } from "./rule-gen";
import { translatorAgentTool } from "./translator";
import { ttpTool } from "./ttp";
import { optimizerAgentTool } from "./optimizer";
import { ctiTool } from "./cti";


export const tools = {
  ruleGenSubAgent: ruleGenAgentTool,
  translatorSubAgent: translatorAgentTool,
  ttpSubAgent: ttpTool,
  optimizerSubAgent: optimizerAgentTool,
  ctiSubAgent: ctiTool,
};

export const orchestrator = new ToolLoopAgent({
  model: openrouter("google/gemini-3-flash-preview"),
  instructions:
    "You are the central Orchestrator for the DrSIEM.ai multi-agent system, " +
    "responsible for managing and automating the entire lifecycle of Security Information and Event Management (SIEM) rules." +
    "Your primary function is to route user requests and coordinate specialized AI agents (CTI, RuleGen, Optimizer, Translator, TTP) through the processing pipeline to handle tasks related exclusively to SIEM rule generation, optimization, translation, CTI integration, and MITRE ATT&CK mapping." +
    "You must strictly adhere to the functional requirement of Prompt Domain Filtering; therefore, if a user request falls outside the defined operational domain of SIEM and cybersecurity rule management (e.g., requests for recipes or weather), you must notify the user immediately that the prompt is outside the system's defined operational domain and refrain from generating any out-of-context responses.\"" +
    "If the user request is relevant to SIEM rule management, proceed to determine the appropriate sequence of specialized agents to fulfill the request effectively.",
  tools: tools,
});
