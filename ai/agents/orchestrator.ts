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
