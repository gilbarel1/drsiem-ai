import { ChatOpenAI } from "@langchain/openai";
import { createAgent, tool } from "langchain";
import { z } from "zod";

const model = new ChatOpenAI({
  modelName: "z-ai/glm-4.5-air:free",
  streaming: true,
  apiKey: process.env.OPENROUTER_API_KEY,
  modelKwargs: {
    tool_choice: "auto",
  },
  configuration: {
    baseURL: "https://openrouter.ai/api/v1",
  },
});

export const ttpAgent = createAgent({
  model: model,
  systemPrompt:
    "You are a MITRE ATT&CK Mapping Agent. " +
    "Your task is to analyze a given SIEM detection rule (in SIGMA, SPL, or AQL format) and map it " +
    "to the most relevant MITRE ATT&CK Tactic and Technique.\n\n" +
    "INSTRUCTIONS:\n" +
    "1. Analyze the logic of the rule: What behavior is it trying to catch?\n" +
    "2. Consult your internal knowledge of the MITRE ATT&CK matrix.\n" +
    "3. Output the specific Tactic (e.g., Persistence) and Technique ID (e.g., T1053).\n" +
    "4. Provide a brief justification for your mapping.",
  responseFormat: z.object({
    tactic: z.string().describe("The MITRE tactic (e.g., 'Defense Evasion')."),
    techniqueId: z.string().describe("The MITRE technique ID (e.g., 'T1027')."),
    techniqueName: z.string().describe("The MITRE technique name (e.g., 'Obfuscated Files or Information')."),
    reasoning: z.string().describe("Explanation of why this rule maps to this specific technique."),
  }),
});

const invokeTtpAgent = async (input: { rule: string }) => {
  return await ttpAgent.invoke({
    messages: [
      {
        role: "user",
        content: `Map the following detection rule to MITRE ATT&CK:\n\n${input.rule}`,
      },
    ],
  });
};

export const ttpTool = tool(invokeTtpAgent, {
  name: "ttp_agent",
  description:
    "Maps a given SIEM detection rule (SIGMA, SPL, or AQL) to relevant MITRE ATT&CK Tactics and Techniques.",
  schema: z.object({
    rule: z.string().describe("The detection rule content to analyze."),
  }),
});
