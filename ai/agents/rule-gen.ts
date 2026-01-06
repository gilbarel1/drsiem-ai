import { ChatOpenAI } from "@langchain/openai";
import { createAgent, tool } from "langchain";
import z from "zod";
import { getTechniquesTool } from "../tools/shared/getTechniques";
import { getMitigationsByTechniqueIdTool } from "../tools/shared/getMitigationsByTechniqueId";

const model = new ChatOpenAI({
    modelName: "xiaomi/mimo-v2-flash:free",
    streaming: true,
    apiKey: process.env.OPENROUTER_API_KEY,
    modelKwargs: {
        tool_choice: "auto",
    },
    configuration: {
        baseURL: "https://openrouter.ai/api/v1",
    }
})

export const techniqueToSigmaAgent = createAgent({
  model: model,
  tools: [getTechniquesTool, getMitigationsByTechniqueIdTool],
  systemPrompt:
    "You are a SIEM rule conversion agent. You convert cyberattack or detection techniques " +
    "into properly formatted SIGMA detection rules. " +
    "\n\nBefore creating a rule, always use the available tools to gather context: " +
    "1. Use 'get_techniques' to search for relevant MITRE ATT&CK techniques based on keywords from the user's description. " +
    "2. Use 'get_mitigations_by_technique_id' with the technique ID to understand the mitigations and defensive context. " +
    "This research helps you create more accurate and comprehensive detection rules. " +
    "\n\nAnalyze the gathered information carefully, extract the key indicators of compromise (IOCs), " +
    "event fields, and detection logic. Output a valid SIGMA YAML rule with appropriate metadata " +
    "(title, description, logsource, detection, and condition). Include relevant MITRE ATT&CK tags in the rule.",
});


const invokeTechniqueToSigma = async (input: { techniqueDescription: string }) => {
  return await techniqueToSigmaAgent.invoke({
    messages: [
      {
        role: "user",
        content: `Convert the following attack technique into a SIGMA rule:\n\n${input.techniqueDescription}`,
      },
    ],
  });
};

export const techniqueToSigmaTool = tool(invokeTechniqueToSigma, {
  name: "technique_to_sigma",
  description:
    "Generate a SIGMA detection rule from a description of a cyberattack or technique.",
  schema: z.object({
    techniqueDescription: z
      .string()
      .describe("A textual description of the attack technique or behavior to convert to a SIGMA rule."),
  }),
});