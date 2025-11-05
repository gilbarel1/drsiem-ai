import { ChatOpenAI } from "@langchain/openai";
import { createAgent, tool } from "langchain";
import z from "zod";

const model = new ChatOpenAI({
  modelName: "z-ai/glm-4.5-air:free",
  streaming: true,
  apiKey: process.env.OPENROUTER_API_KEY,
  configuration: {
    baseURL: "https://openrouter.ai/api/v1",
  },
});

export const translator = createAgent({
  model: model,
  systemPrompt:
    "You are a SIEM rule translator agent. You translate detection rules between different formats " +
    "(SIGMA, Splunk SPL, QRadar AQL). Analyze the input rule and convert it to the requested format. " +
    "Return ONLY the translated code without any introductory text, explanations, or phrases like 'Here is the translation'. " +
    "Output should be the raw query/rule code directly, nothing else.",
});

const invokeTranslator = async (input: { rule: string; inputFormat: "SIGMA" | "Splunk SPL" | "QRadar AQL"; outputFormat: "SIGMA" | "Splunk SPL" | "QRadar AQL" }) => {
  return await translator.invoke(
    {
      messages: [
        { role: "user", content: `Translate the following rule from ${input.inputFormat} to ${input.outputFormat}: ${input.rule}` },
      ],
    }
  );
};

export const translatorTool = tool(
  invokeTranslator,
  {
    name: "translator",
    description:
      "Translate a detection rule between different formats (SIGMA, Splunk SPL, QRadar AQL).",
    schema: z.object({
      rule: z.string().describe("The detection rule to translate."),
      inputFormat: z
        .enum(["SIGMA", "Splunk SPL", "QRadar AQL"])
        .describe("The input format of the detection rule."),
      outputFormat: z
        .enum(["SIGMA", "Splunk SPL", "QRadar AQL"])
        .describe("The output format of the detection rule."),
    }),
  }
);
