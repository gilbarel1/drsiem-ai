import { openrouter } from '@openrouter/ai-sdk-provider'
import { tool, ToolLoopAgent } from 'ai'
import { z } from 'zod/v4';
import { 
    streamSubagent, 
    subagentOutputSchema,
} from '../utils/streamSubagent';

export const ctiAgent = new ToolLoopAgent({
  model: openrouter("google/gemini-3-flash-preview"),
  instructions:
    "You are a Cyber Threat Intelligence (CTI) Analyst Agent. " +
    "Your goal is to analyze unstructured threat reports (blogs, IOC lists, intelligence feeds) " +
    "and extract actionable Indicators of Compromise (IOCs) to generate a SIGMA detection rule.\n\n" +
    "INSTRUCTIONS:\n" +
    "1. Identify behavioral patterns and static indicators (File Hashes, IPs, Domains, Registry Keys, Command Lines).\n" +
    "2. Filter out generic or non-detectable information.\n" +
    "3. Construct a valid SIGMA YAML rule. Ensure you fill in the 'detection' section with the specific extracted IOCs.\n" +
    "4. If multiple distinct threats are present, focus on the most critical one.",
});


export const ctiTool = tool({
    description: "Analyzes unstructured Threat Intelligence (CTI) text or reports and generates a corresponding SIGMA detection rule.",
    inputSchema: z.object({
        prompt: z.string(),
    }),
    outputSchema: subagentOutputSchema,
    execute: async function* (input) {
        console.log("CTI Agent received input:", input);
        yield* streamSubagent(ctiAgent, input.prompt);
    },
});