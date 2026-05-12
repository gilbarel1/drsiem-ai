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
    "\n\nUse ONLY the tool that matches the requested target format — never call more than one translation tool per request:" +
    "\n- Sigma → Splunk SPL: use translateSigmaToSplunk" +
    "\n- Sigma → QRadar AQL: use translateSigmaToQRadar" +
    "\n- Splunk SPL → Sigma: use parseSplunkRule to parse the SPL into a structured AST, then construct the Sigma rule from it." +
    "\n\nIf any tool returns an error, do not give up. Instead, acknowledge the error and provide the best possible " +

    "\n\n════════════════════════════════════════════════════════════" +
    "\n  CRITICAL: HANDLING SIGMA CORRELATION RULES" +
    "\n════════════════════════════════════════════════════════════" +
    "\nSigma correlation rules consist of TWO YAML documents separated by '---':" +
    "\n  1. A base detection rule (with 'name:' field)" +
    "\n  2. A correlation rule (with 'correlation:' section referencing the base rule by name)" +
    "\n" +
    "\nWhen translating a correlation rule to Splunk SPL/QRadar AQL:" +
    "\n  - You MUST pass the COMPLETE input (both YAML documents with the '---' separator) to translateSigmaToSplunk or translateSigmaToQRadar (matching the requested target format)." +
    "\n  - DO NOT extract or pass only the correlation document — the tool will fail with 'Rule ... not found in rule collection'." +
    "\n  - DO NOT modify or restructure the documents — pass them exactly as received." +

    "\n\nWhen translating Sigma rules to Splunk SPL, use the translateSigmaToSplunk tool. " +
    "When translating Sigma rules to QRadar AQL, use the translateSigmaToQRadar tool — pass the Sigma YAML exactly as received (including the full correlation document if present), and return the resulting AQL query as-is without modification. " +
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
    description: "A subagent that can translate SIEM detection rules between formats (Sigma, Splunk SPL, QRadar AQL).",
    inputSchema: z.object({
        rule: z.string().describe("The full rule text to translate, passed as-is."),
        targetFormat: z.enum(["splunk", "qradar", "sigma"]).describe("The target format to translate the rule into."),
    }),
    outputSchema: subagentOutputSchema,
    execute: async function* (input) {
        console.log(`[ORCHESTRATOR] Delegating to translator agent (target: ${input.targetFormat})`);
        console.log(`[TRANSLATOR] Translating rule (${input.rule.length} chars) to ${input.targetFormat}`);
        const prompt = `Translate the following rule to ${input.targetFormat}:\n\n${input.rule}`;
        yield* streamSubagent(translatorAgent, prompt);
    },
});



