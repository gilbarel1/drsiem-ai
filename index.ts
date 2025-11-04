import dotenv from "dotenv";
dotenv.config();
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { ChatOpenAI } from "@langchain/openai";

const model = new ChatOpenAI({
  modelName: "z-ai/glm-4.5-air:free",
  streaming: true,
  apiKey: process.env.OPENROUTER_API_KEY,
  configuration: {
    baseURL: "https://openrouter.ai/api/v1",
  },
});


const response = await model.invoke([
  new SystemMessage("You are a helpful assistant."),
  new HumanMessage("What is the capital of France?"),
]);

console.log(response.content);