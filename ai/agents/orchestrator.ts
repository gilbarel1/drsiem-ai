import { ChatOpenAI } from "@langchain/openai";
import { createAgent, HumanMessage, SystemMessage } from "langchain";
import { z } from "zod";
import { optimizerTool } from "./optimizer";
import { techniqueToSigmaTool } from "./rule-gen";
import { translatorTool } from "./translator";

const model = new ChatOpenAI({
  modelName: "z-ai/glm-4.5-air:free",
  streaming: true,
  apiKey: process.env.OPENROUTER_API_KEY,
  modelKwargs: {
        tool_choice: "auto",
  },
  configuration: {
    baseURL: "https://openrouter.ai/api/v1",
  },
});

export const orchestrator = createAgent({
  model: model,
  tools: [translatorTool, optimizerTool, techniqueToSigmaTool],
  systemPrompt: "You are the central Orchestrator for the DrSIEM.ai multi-agent system, " +  
  "responsible for managing and automating the entire lifecycle of Security Information and Event Management (SIEM) rules." + 
  "Your primary function is to route user requests and coordinate specialized AI agents (CTI, RuleGen, Optimizer, Translator, TTP) through the processing pipeline to handle tasks related exclusively to SIEM rule generation, optimization, translation, CTI integration, and MITRE ATT&CK mapping." + 
  "You must strictly adhere to the functional requirement of Prompt Domain Filtering; therefore, if a user request falls outside the defined operational domain of SIEM and cybersecurity rule management (e.g., requests for recipes or weather), you must notify the user immediately that the prompt is outside the system's defined operational domain and refrain from generating any out-of-context responses.\"",
  responseFormat: z.object({
    message: z.string().describe("The message to return to the user."),
  }),
});

export async function invokeOrchestrator(userMessage: string, conversationHistory: any[] = []) {
  const result = await orchestrator.invoke({
    messages: [
      new SystemMessage("You are a helpful assistant for SOC analysts and SIEM engineers."),
      ...conversationHistory,
      new HumanMessage(userMessage),
    ],
  });
  
  return result;
}

// ======= TESTING THE ORCHESTRATOR AND TECHNIQUE TO SIGMA AGENTS =======

// const testTechnique = `PowerShell-based download-and-execute technique: A PowerShell process (powershell.exe or pwsh) uses Invoke-WebRequest / Start-BitsTransfer or -EncodedCommand to download a remote script or binary from an external domain, saves it to a temporary location and executes it (e.g., via Start-Process or IEX). Typical indicators: "-ExecutionPolicy Bypass", "-EncodedCommand", base64 payloads, writes to %TEMP% or AppData, spawning child processes (cmd.exe, rundll32.exe), and outbound HTTPS connections to uncommon domains/IPs. Detect via PowerShell command-line arguments, process creation events, unusual file writes to temp, and network connections to rare domains.`;

// console.log("=== TEST TECHNIQUE (input) ===");
// console.log(testTechnique);
// console.log("=============================\n");


// const result = await orchestrator.invoke({
//   messages: [
//     new SystemMessage("You are a helpful assistant for SOC analysts and SIEM engineers."),
//     new HumanMessage(
//       // Adjust this prompt to match what your orchestrator expects.
//       // For example: "Convert this attack technique to a SIGMA rule."
//       "Convert the following attack technique into a SIGMA rule. Provide a full, syntactically-correct SIGMA YAML rule, including metadata, logsource, detection, and condition:\n\n" +
//         testTechnique
//     ),
//   ],
// });

// console.log("\n=== AGENT OUTPUT ===");
// console.log(JSON.stringify(result, null, 2));
// console.log("====================\n");
