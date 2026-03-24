import { openrouter } from "@openrouter/ai-sdk-provider";
import { ToolLoopAgent, tool } from "ai";
import { z } from "zod/v4";
import { parseSplunkRule } from "../tools/translator/splunk_parser";
import { translateSigmaToQRadar } from "../tools/translator/translate-sigma-to-qradar";
import { translateSigmaToSplunk } from "../tools/translator/translate-sigma-to-splunk";
import {
    streamSubagent,
    subagentOutputSchema,
} from "../utils/streamSubagent";

export const translatorAgent = new ToolLoopAgent({
    model: openrouter("google/gemini-3-flash-preview"),
    instructions:
    "You are a SIEM rule translator agent. You translate detection rules between different formats " +
    "(SIGMA, Splunk SPL, QRadar AQL). Analyze the input rule and convert it to the requested format. " +
    "Provide clear, syntactically correct translations with your explanations." +
    "\n\nWhen translating Sigma rules to Splunk SPL, use the translateSigmaToSplunk tool. " +
    "When translating Sigma rules to QRadar AQL, use the translateSigmaToQRadar tool. " +
    "When translating Splunk SPL rules to Sigma, use the parseSplunkRule tool to parse the SPL into a structured AST first, " +
    "then construct the equivalent Sigma rule from the parsed structure. " +
    "If any tool returns an error, do not give up. Instead, acknowledge the error and provide the best possible " +
    "translation using your internal knowledge of SIEM query languages.",
    tools: {
        translateSigmaToSplunk,
        translateSigmaToQRadar,
        parseSplunkRule,
    },
});

export const translatorAgentTool = tool({
    description: "A subagent that can translate SIEM detection rules",
    inputSchema: z.object({
        prompt: z.string().describe("Always pass the whole rule as is to the subagent."),
    }),
    outputSchema: subagentOutputSchema,
    execute: async function* (input) {
        console.log("Translator tool input:", input);
        yield* streamSubagent(translatorAgent, input.prompt);
    },
});



