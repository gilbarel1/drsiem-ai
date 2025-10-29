import { ChatOpenAI } from "@langchain/openai";

const model = new ChatOpenAI(
  {
    modelName: "z-ai/glm-4.5-air:free",
    streaming: true,
    apiKey: process.env.OPENROUTER_API_KEY,
    configuration: {
      baseURL: "https://openrouter.ai/api/v1",
    },
  },
);

const response = await model.invoke("hi, how are you?");
console.log(response.content);