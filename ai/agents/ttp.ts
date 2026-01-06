import { ChatOpenAI } from "@langchain/openai";
import { createAgent, tool } from "langchain";
import { z } from "zod";
import { getTechniquesTool } from "../tools/shared/getTechniques";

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

export const ttpAgent = createAgent({
  model: model,
  tools: [getTechniquesTool],
  systemPrompt:
    "You are a MITRE ATT&CK Mapping Agent. " +
    "Your task is to analyze a given SIEM detection rule (in SIGMA, SPL, or AQL format) and map it " +
    "to the most relevant MITRE ATT&CK Tactic and Technique.\n\n" +
    "INSTRUCTIONS:\n" +
    "1. **Analyze the Rule**: Carefully examine the detection rule logic, including field names, operators, and values.\n" +
    "If the rule is invalid or cannot be parsed, respond with an error message indicating the issue and stop further processing.\n" +
    "2. **Generate Natural Language Description**: Write a clear, detailed description of what behavior or attack " +
    "technique the rule is designed to detect. Explain in plain English what malicious activity would trigger this rule.\n" +
    "3. **Extract Keywords**: From your natural language description, extract EXACTLY 2-3 high-level MITRE ATT&CK-related keywords. " +
    "DO NOT use more than 3 keywords. Focus on broad attack concepts, not specific tool names or commands. " +
    "Good examples: 'credential dumping', 'persistence', 'lateral movement', 'process injection'. " +
    "Bad examples: 'mimikatz', 'sekurlsa', 'powershell.exe' (too specific).\n" +
    "4. **Search for Techniques**: Use the `get_techniques` tool with your 2-3 extracted keywords to find matching " +
    "MITRE ATT&CK techniques. IMPORTANT: Pass only 2-3 keywords maximum to the tool.\n" +
    "5. **Select Best Match**: From the search results, select the most relevant technique that aligns with " +
    "the rule's detection intent.\n" +
    "6. **Output**: Provide the specific Tactic (e.g., Persistence), Technique ID (e.g., T1053), technique name, " +
    "and a justification explaining why this mapping is appropriate based on your analysis.",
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
