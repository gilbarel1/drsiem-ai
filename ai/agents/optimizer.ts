import { StateGraph, START, END, Annotation } from "@langchain/langgraph";
import { ChatOpenAI } from "@langchain/openai";
import { SystemMessage, HumanMessage, AIMessage, type BaseMessage } from "@langchain/core/messages";

const model = new ChatOpenAI({
  modelName: "z-ai/glm-4.5-air:free",
  streaming: true,
  apiKey: process.env.OPENROUTER_API_KEY,
  configuration: {
    baseURL: "https://openrouter.ai/api/v1",
  },
});

// State definition for optimizer
const OptimizerState = Annotation.Root({
  messages: Annotation<BaseMessage[]>({
    reducer: (x, y) => x.concat(y),
  }),
});

// Optimizer node that improves SIEM rules
async function optimizerNode(state: typeof OptimizerState.State) {
  const systemPrompt = new SystemMessage(
    "You are a SIEM rule optimizer agent. You analyze detection rules and optimize them to " +
    "reduce false positives, improve performance, and enhance detection accuracy. " +
    "Provide specific recommendations and optimized versions of the rules with explanations."
  );

  const messages = [systemPrompt, ...state.messages];
  const response = await model.invoke(messages);

  return {
    messages: [response],
  };
}

// Build the optimizer subgraph
const optimizerGraph = new StateGraph(OptimizerState)
  .addNode("optimize", optimizerNode)
  .addEdge(START, "optimize")
  .addEdge("optimize", END);

export const optimizerSubgraph = optimizerGraph.compile();



