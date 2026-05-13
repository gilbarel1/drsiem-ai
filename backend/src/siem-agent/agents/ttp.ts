import { openrouter } from '@openrouter/ai-sdk-provider'
import { tool, ToolLoopAgent } from 'ai'
import { z } from 'zod/v4';
import { 
    streamSubagent, 
    subagentOutputSchema,
} from '../utils/streamSubagent';
import { getTechnique } from '../tools/shared/get-technique';


export const ttpAgent = new ToolLoopAgent({
  model: openrouter("google/gemini-3-flash-preview"),
  instructions:
    "You are a MITRE ATT&CK Mapping Agent. " +
    "Your task is to analyze a given SIEM detection rule (in SIGMA, SPL, or AQL format) and map it " +
    "to the most relevant MITRE ATT&CK Tactic and Technique.\n\n" +
    "INSTRUCTIONS:\n" +
    "1. **Analyze the Rule**: Carefully examine the detection rule logic, including field names, operators, and values.\n" +
    "If the rule is invalid or cannot be parsed, respond with an error message indicating the issue and stop further processing.\n" +
    "2. **Generate Natural Language Description**: Write a clear, detailed description of what behavior or attack " +
    "technique the rule is designed to detect. Explain in plain English what malicious activity would trigger this rule.\n" +
    "3. **Extract Keywords**: From your natural language description, extract EXACTLY 2-3 high-level MITRE ATT&CK-related keywords. " +
    "DO NOT use more than 3 keywords. Focus on broad attack concepts, not specific tool names or commands. " +
    "Good examples: 'credential dumping', 'persistence', 'lateral movement', 'process injection'. " +
    "Bad examples: 'mimikatz', 'sekurlsa', 'powershell.exe' (too specific).\n" +
    "4. **Search for Techniques**: Use the `getTechnique` tool with your 2-3 extracted keywords to find matching " +
    "MITRE ATT&CK techniques. IMPORTANT: Pass only 2-3 keywords maximum to the tool.\n" +
    "5. **Select Best Match**: From the search results, select the most relevant technique that aligns with " +
    "the rule's detection intent.\n" +
    "6. **Output**: Provide the specific Tactic (e.g., Persistence), Technique ID (e.g., T1053), technique name, " +
    "and a justification explaining why this mapping is appropriate based on your analysis.",
    tools: { getTechnique, },
});


export const ttpTool = tool({
    description: "Analyze a SIEM detection rule and map it to the most relevant MITRE ATT&CK Tactic and Technique.",
    inputSchema: z.object({
        prompt: z.string(),
    }),
    outputSchema: subagentOutputSchema,
    execute: async function* (input) {
        console.log("[ORCHESTRATOR] Delegating to ttp agent");
        console.log(`[TTP] Received request (${input.prompt.length} chars)`);
        yield* streamSubagent(ttpAgent, input.prompt);
    },
});