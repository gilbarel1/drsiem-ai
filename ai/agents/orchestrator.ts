import { ChatOpenAI } from "@langchain/openai";
import { createAgent, HumanMessage, SystemMessage } from "langchain";
import { z } from "zod";
import { translatorTool } from "./translator";
import { optimizerTool } from "./optimizer";
import { techniqueToSigmaTool } from "./rule-gen";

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
  systemPrompt: "You are a helpful assistant.",
  responseFormat: z.object({
    message: z.string().describe("The message to return to the user."),
  }),
});

async function runOrchestrator() {
  try {
    const response = await orchestrator.invoke({
      messages: [{ role: "human", content: "Translate this SIGMA rule to Splunk SPL: title: Suspicious PowerShell Execution from Office\nid: 223e4567-e89b-12d3-a456-426614174001\ndescription: Detects PowerShell launched by Microsoft Office processes (potential malicious macro activity).\nstatus: stable\nauthor: Gil Barel\ndate: 2025/10/30\nlogsource:\n  product: windows\n  service: sysmon\ndetection:\n  selection:\n    EventID: 1\n    ParentImage|endswith:\n      - winword.exe\n      - excel.exe\n      - powerpnt.exe\n    Image|endswith: powershell.exe\n  condition: selection\nlevel: high\ntags:\n  - attack.execution\n  - attack.t1059.001" }]
    });
    if (response.structuredResponse.message) {
      console.log(response.structuredResponse.message);
    }
  } catch (error) {
    console.error("Error:", error);
  }
}
runOrchestrator();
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
