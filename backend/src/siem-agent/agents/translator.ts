import { openrouter } from "@openrouter/ai-sdk-provider";
import { ToolLoopAgent, tool } from "ai";
import { z } from "zod/v4";
import { parseSplunkRule } from "../tools/translator/splunk_parser";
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

    "\n\n════════════════════════════════════════════════════════════" +
    "\n  CRITICAL: HANDLING SIGMA CORRELATION RULES" +
    "\n════════════════════════════════════════════════════════════" +
    "\nSigma correlation rules consist of TWO YAML documents separated by '---':" +
    "\n  1. A base detection rule (with 'name:' field)" +
    "\n  2. A correlation rule (with 'correlation:' section referencing the base rule by name)" +
    "\n" +
    "\nWhen translating a correlation rule to Splunk SPL:" +
    "\n  - You MUST pass the COMPLETE input (both YAML documents with the '---' separator) to translateSigmaToSplunk." +
    "\n  - DO NOT extract or pass only the correlation document — the tool will fail with 'Rule ... not found in rule collection'." +
    "\n  - DO NOT modify or restructure the documents — pass them exactly as received." +

    "\n\nWhen translating Sigma rules to Splunk SPL, use the translateSigmaToSplunk tool. " +
    "When translating Splunk SPL rules to Sigma, use the parseSplunkRule tool to parse the SPL into a structured AST first, " +
    "then construct the equivalent Sigma rule from the parsed structure. " +
    "If any tool returns an error, do not give up. Instead, acknowledge the error and provide the best possible " +
    "translation using your internal knowledge of SIEM query languages.",
    tools: {
        translateSigmaToSplunk,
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



