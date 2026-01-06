import { ChatOpenAI } from "@langchain/openai";
import { createAgent, tool } from "langchain";
import z from "zod";

const model = new ChatOpenAI({
  modelName: "xiaomi/mimo-v2-flash:free",
  streaming: true,
  apiKey: process.env.OPENROUTER_API_KEY,
  configuration: {
    baseURL: "https://openrouter.ai/api/v1",
  },
});

const optimizer = createAgent({
  model: model,
  systemPrompt:
    "You are a SIEM rule optimization agent. You analyze detection rules and optimize them for " +
    "better performance, efficiency, and readability. Identify redundant conditions, simplify complex logic, " +
    "and suggest improvements while maintaining the rule's detection capabilities.",
});

const invokeOptimizer = async (input: { rule: string; ruleFormat: "SIGMA" | "Splunk SPL" | "QRadar AQL" }) => {
  return await optimizer.invoke(
    {
      messages: [
        { role: "user", content: `Optimize the following ${input.ruleFormat} detection rule for better performance and readability: ${input.rule}` },
      ],
    }
  );
};

export const optimizerTool = tool(
  invokeOptimizer,
  {
    name: "optimizer",
    description:
      "Optimize a detection rule for better performance, efficiency, and readability.",
    schema: z.object({
      rule: z.string().describe("The detection rule to optimize."),
      ruleFormat: z
        .enum(["SIGMA", "Splunk SPL", "QRadar AQL"])
        .describe("The format of the detection rule."),
    }),
  }
);
