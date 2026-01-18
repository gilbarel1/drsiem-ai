import { ChatOpenAI } from "@langchain/openai";
import { createAgent, HumanMessage, SystemMessage } from "langchain";
import { z } from "zod";
import { optimizerTool } from "./optimizer";
import { techniqueToSigmaTool } from "./rule-gen";
import { translatorTool } from "./translator";

import { ctiTool } from "./cti";
import { ttpTool } from "./ttp";

const model = new ChatOpenAI({
  modelName: "xiaomi/mimo-v2-flash:free",
  streaming: true,
  apiKey: process.env.OPENROUTER_API_KEY,
  modelKwargs: {
        tool_choice: "auto",
  },
  configuration: {
    baseURL: "https://openrouter.ai/api/v1",
  },
});

export const orchestrator = createAgent({
  name: "orchestrator",
  model: model,
  tools: [translatorTool, optimizerTool, techniqueToSigmaTool, ctiTool, ttpTool],
  systemPrompt: "You are the central Orchestrator for the DrSIEM.ai multi-agent system, " +  
  "responsible for managing and automating the entire lifecycle of Security Information and Event Management (SIEM) rules. " + 
  "Your primary function is to route user requests and coordinate specialized AI agents through the processing pipeline. " +
  "When returning YAML rules (like SIGMA) " +
  "If a user request falls outside SIEM and cybersecurity rule management, notify the user that it's outside the system's domain. " +
  "If the request is relevant to SIEM rule management, use the appropriate tools to fulfill it.",
  responseFormat: z.object({
    message: z.string().describe("The message to return to the user. For YAML rules, wrap in ```yaml code blocks."),
  }),
});
