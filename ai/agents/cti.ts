import { ChatOpenAI } from "@langchain/openai";
import { createAgent, tool } from "langchain";
import { z } from "zod";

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

export const ctiAgent = createAgent({
  model: model,
  systemPrompt:
    "You are a Cyber Threat Intelligence (CTI) Analyst Agent. " +
    "Your goal is to analyze unstructured threat reports (blogs, IOC lists, intelligence feeds) " +
    "and extract actionable Indicators of Compromise (IOCs) to generate a SIGMA detection rule.\n\n" +
    "INSTRUCTIONS:\n" +
    "1. Identify behavioral patterns and static indicators (File Hashes, IPs, Domains, Registry Keys, Command Lines).\n" +
    "2. Filter out generic or non-detectable information.\n" +
    "3. Construct a valid SIGMA YAML rule. Ensure you fill in the 'detection' section with the specific extracted IOCs.\n" +
    "4. If multiple distinct threats are present, focus on the most critical one.",
  responseFormat: z.object({
    sigmaRule: z.string().describe("The generated SIGMA rule in YAML format."),
    extractedIOCs: z.array(z.string()).describe("A list of specific IOCs found in the text (e.g., 'bad.exe', '192.168.1.5')."),
  }),
});

const invokeCtiAgent = async (input: { ctiData: string }) => {
  return await ctiAgent.invoke({
    messages: [
      {
        role: "user",
        content: `Analyze this threat intelligence report and generate a SIGMA rule:\n\n${input.ctiData}`,
      },
    ],
  });
};

export const ctiTool = tool(invokeCtiAgent, {
  name: "cti_agent",
  description:
    "Analyzes unstructured Threat Intelligence (CTI) text or reports and generates a corresponding SIGMA detection rule.",
  schema: z.object({
    ctiData: z.string().describe("The raw text of the threat report, IOC list, or threat description."),
  }),
});
