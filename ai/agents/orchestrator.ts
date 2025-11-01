import { StateGraph, START, END, Annotation } from "@langchain/langgraph";
import { ChatOpenAI } from "@langchain/openai";
import { SystemMessage, HumanMessage, AIMessage, type BaseMessage } from "@langchain/core/messages";
import { translatorSubgraph } from "./translator.js";
import { optimizerSubgraph } from "./optimizer.js";

const model = new ChatOpenAI({
  modelName: "z-ai/glm-4.5-air:free",
  streaming: true,
  apiKey: process.env.OPENROUTER_API_KEY,
  configuration: {
    baseURL: "https://openrouter.ai/api/v1",
  },
});

// State definition for orchestrator
const OrchestratorState = Annotation.Root({
  messages: Annotation<BaseMessage[]>({
    reducer: (x, y) => x.concat(y),
  }),
  nextAgent: Annotation<string>({
    reducer: (x, y) => y ?? x,
    default: () => "",
  }),
  agentPrompt: Annotation<string>({
    reducer: (x, y) => y ?? x,
    default: () => "",
  }),
  agentResult: Annotation<string>({
    reducer: (x, y) => y ?? x,
    default: () => "",
  }),
  originalRequest: Annotation<string>({
    reducer: (x, y) => y ?? x,
    default: () => "",
  }),
});

// Supervisor node that decides what to do and prepares prompts for subagents
async function supervisorNode(state: typeof OrchestratorState.State) {
  // Store original request if not already stored
  const originalRequest = state.originalRequest || 
    state.messages[state.messages.length - 1]?.content?.toString() || "";

  const systemPrompt = new SystemMessage(
    "You are an orchestrator of a SIEM agent system. You coordinate multiple specialized agents to fulfill user requests.\n\n" +
    "Available subagents:\n" +
    "- 'translator': Translates SIEM rules between formats (SIGMA, Splunk SPL, QRadar AQL)\n" +
    "- 'optimizer': Optimizes SIEM rules to reduce false positives and improve performance\n\n" +
    (state.agentResult ? 
      "A subagent has completed its task. Review the result and decide:\n" +
      "1. If the task is complete, respond with 'DONE' and summarize the final result for the user\n" +
      "2. If another subagent should be invoked, respond with the agent name ('translator' or 'optimizer') " +
      "followed by '|' and a specific prompt for that agent\n\n" +
      `Previous agent result:\n${state.agentResult}\n\n` +
      "Your response format:\n" +
      "- If done: DONE\n" +
      "- If continue: <agent_name>|<specific prompt for agent>"
      :
      "Analyze the user's request and decide which subagent should handle it.\n" +
      "Respond with the agent name ('translator' or 'optimizer') followed by '|' and a specific, " +
      "detailed prompt tailored for that agent.\n\n" +
      "Format: <agent_name>|<specific prompt for agent>"
    )
  );

  const userMessage = state.agentResult
    ? new HumanMessage(`Original request: ${originalRequest}`)
    : (state.messages[state.messages.length - 1] || new HumanMessage(originalRequest));

  const response = await model.invoke([systemPrompt, userMessage]);
  const responseText = response.content.toString().trim();

  // Parse response
  if (responseText.startsWith("DONE")) {
    return {
      nextAgent: "done",
      originalRequest,
      messages: [new AIMessage(state.agentResult || "Task completed.")],
    };
  }

  // Parse agent name and prompt
  const separatorIndex = responseText.indexOf("|");
  if (separatorIndex === -1) {
    // Fallback parsing
    const lowerResponse = responseText.toLowerCase();
    if (lowerResponse.includes("translator")) {
      return {
        nextAgent: "translator",
        agentPrompt: originalRequest,
        originalRequest,
      };
    } else if (lowerResponse.includes("optimizer")) {
      return {
        nextAgent: "optimizer",
        agentPrompt: originalRequest,
        originalRequest,
      };
    }
    return { nextAgent: "done", originalRequest };
  }

  const agentName = responseText.substring(0, separatorIndex).trim().toLowerCase();
  const agentPrompt = responseText.substring(separatorIndex + 1).trim();

  return {
    nextAgent: agentName,
    agentPrompt,
    originalRequest,
  };
}

// Wrapper for translator that uses the prepared prompt
async function translatorWrapper(state: typeof OrchestratorState.State) {
  const prompt = state.agentPrompt || state.messages[state.messages.length - 1]?.content?.toString() || "";
  const result = await translatorSubgraph.invoke({
    messages: [new HumanMessage(prompt)],
  });
  
  const agentResult = result.messages[result.messages.length - 1]?.content?.toString() || "";
  
  return {
    agentResult,
    nextAgent: "supervisor", // Go back to supervisor
  };
}

// Wrapper for optimizer that uses the prepared prompt
async function optimizerWrapper(state: typeof OrchestratorState.State) {
  const prompt = state.agentPrompt || state.messages[state.messages.length - 1]?.content?.toString() || "";
  const result = await optimizerSubgraph.invoke({
    messages: [new HumanMessage(prompt)],
  });
  
  const agentResult = result.messages[result.messages.length - 1]?.content?.toString() || "";
  
  return {
    agentResult,
    nextAgent: "supervisor", // Go back to supervisor
  };
}

// Routing function
function routeNext(state: typeof OrchestratorState.State): string {
  const next = state.nextAgent || "done";
  if (next === "translator") return "translator";
  if (next === "optimizer") return "optimizer";
  if (next === "supervisor") return "supervisor";
  return "done";
}

// Build the orchestrator graph with supervisor pattern
const orchestratorGraph = new StateGraph(OrchestratorState)
  .addNode("supervisor", supervisorNode)
  .addNode("translator", translatorWrapper)
  .addNode("optimizer", optimizerWrapper)
  .addEdge(START, "supervisor")
  .addConditionalEdges("supervisor", routeNext, {
    translator: "translator",
    optimizer: "optimizer",
    supervisor: "supervisor",
    done: END,
  })
  .addConditionalEdges("translator", routeNext, {
    supervisor: "supervisor",
    done: END,
  })
  .addConditionalEdges("optimizer", routeNext, {
    supervisor: "supervisor",
    done: END,
  });

export const orchestrator = orchestratorGraph.compile();

const result = await orchestrator.invoke({
  messages: [new HumanMessage("Translate the following Sigma rule to Splunk SPL: $process_name = 'svchost.exe' AND $process_path = 'C:\\Windows\\System32\\svchost.exe'")],
});

console.log(result.agentResult);
