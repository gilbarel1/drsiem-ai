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

// State definition for translator
const TranslatorState = Annotation.Root({
  messages: Annotation<BaseMessage[]>({
    reducer: (x, y) => x.concat(y),
  }),
});

// Translator node that converts SIEM rules between formats
async function translatorNode(state: typeof TranslatorState.State) {
  const systemPrompt = new SystemMessage(
    "You are a SIEM rule translator agent. You translate detection rules between different formats " +
    "(SIGMA, Splunk SPL, QRadar AQL). Analyze the input rule and convert it to the requested format. " +
    "Provide clear, syntactically correct translations."
  );

  const messages = [systemPrompt, ...state.messages];
  const response = await model.invoke(messages);

  return {
    messages: [response],
  };
}

// Build the translator subgraph
const translatorGraph = new StateGraph(TranslatorState)
  .addNode("translate", translatorNode)
  .addEdge(START, "translate")
  .addEdge("translate", END);

export const translatorSubgraph = translatorGraph.compile();



