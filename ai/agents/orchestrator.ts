import { ChatOpenAI } from "@langchain/openai";
import { createAgent, SystemMessage } from "langchain";
import { z } from "zod";
import { translatorTool } from "./translator";
import { optimizerTool } from "./optimizer";

const model = new ChatOpenAI({
  modelName: "z-ai/glm-4.5-air:free",
  streaming: true,
  apiKey: process.env.OPENROUTER_API_KEY,
  configuration: {
    baseURL: "https://openrouter.ai/api/v1",
  },
});

const orchestrator = createAgent({
  model: model,
  tools: [translatorTool, optimizerTool],
  systemPrompt: "You are a helpful assistant.",
  responseFormat: z.object({
    message: z.string().describe("The message to return to the user."),
  }),
});


