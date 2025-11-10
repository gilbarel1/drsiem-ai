import { ChatOpenAI } from "@langchain/openai";
import { createAgent, tool } from "langchain";
import z from "zod";

const model = new ChatOpenAI({
    modelName: "z-ai/glm-4.5-air:free",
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
  systemPrompt:
    "You are a SIEM rule conversion agent. You convert cyberattack or detection techniques " +
    "into properly formatted SIGMA detection rules. Analyze the given description carefully, " +
    "extract the key indicators of compromise (IOCs), event fields, and detection logic. " +
    "Output a valid SIGMA YAML rule with appropriate metadata (title, description, logsource, detection, and condition).",
  responseFormat: z.object({
    sigmaRule: z.string().describe("A complete SIGMA rule in YAML format."),
  }),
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