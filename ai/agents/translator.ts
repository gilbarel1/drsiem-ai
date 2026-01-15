import { ChatOpenAI } from "@langchain/openai";
import { createAgent, tool } from "langchain";
import { parseSplunkSPL, splunkParserSchema } from "../tools/translator/splunk_parser";
import z from "zod";
import {
  InvalidSigmaRuleError,
  UnsupportedBackendError
} from "../tools/shared/errors";
import {
  checkServiceHealth,
  convertWithPySigma,
  mapFormatToBackend,
} from "../tools/translator/pysigma_bridge";

const model = new ChatOpenAI({
  modelName: "z-ai/glm-4.5-air:free",
  streaming: true,
  apiKey: process.env.OPENROUTER_API_KEY,
  configuration: {
    baseURL: "https://openrouter.ai/api/v1",
  },
});

export const translator = createAgent({
  model: model,
  systemPrompt:
    "You are a SIEM rule translator agent. You translate detection rules between different formats " +
    "(SIGMA, Splunk SPL, QRadar AQL). Analyze the input rule and convert it to the requested format. " +
    "Provide clear, syntactically correct translations with your explanations."
});

/**
 * Standalone tool: Splunk SPL -> restricted AST (detection subset).
 * Useful for SPL->Sigma flows and for debugging/validation.
 */
export const splunkParserTool = tool(
  async (input: { spl: string }) => {
    const result = parseSplunkSPL(input.spl);
    return {
      ok: result.ok,
      search: result.search,
      pipes: result.pipes,
      ast: result.ast,
      regexConstraints: result.regexConstraints,
      unsupported: result.unsupported,
      errors: result.errors,
    };
  },
  {
    name: "splunk_spl_parser",
    description:
      "Parse Splunk SPL into a restricted detection AST (AND/OR/NOT, field comparisons, IN lists). " +
      "Also extracts simple '| regex field=\"pattern\"' constraints and reports unsupported pipeline commands.",
    schema: splunkParserSchema,
  }
);

const invokeTranslator = async (input: {
  rule: string;
  inputFormat: "SIGMA" | "Splunk SPL" | "QRadar AQL";
  outputFormat: "SIGMA" | "Splunk SPL" | "QRadar AQL";
}) => {
  // Strategy: Use pySigma for SIGMA → SIEM conversions (more accurate)
  // Fall back to LLM for SIEM → SIGMA or when pySigma unavailable

  const isFromSigma = input.inputFormat === "SIGMA";
  const backend = mapFormatToBackend(input.outputFormat);

  console.log(`[Translator] Translation request: ${input.inputFormat} → ${input.outputFormat}`);

  // Splunk SPL -> SIGMA: parse SPL into AST first, then ask LLM to generate Sigma FROM AST.
  // This significantly reduces hallucinations compared to giving raw SPL to the LLM.
  if (input.inputFormat === "Splunk SPL" && input.outputFormat === "SIGMA") {
    console.log("[Translator] SPL→SIGMA: parsing SPL into AST first");
    const parsed = parseSplunkSPL(input.rule);

    const astJson = parsed.ast ? JSON.stringify(parsed.ast, null, 2) : "null";
    const regexJson = JSON.stringify(parsed.regexConstraints ?? [], null, 2);
    const unsupportedStr = (parsed.unsupported ?? []).join(", ") || "(none)";
    const errorsStr = (parsed.errors ?? []).join("\n") || "(none)";

    return await translator.invoke({
      messages: [
        {
          role: "user",
          content:
            "Convert the following Splunk SPL detection query into a Sigma rule.\n\n" +
            "Rules/Constraints:\n" +
            "- Use ONLY what is representable in Sigma (boolean logic + field matches / lists / regex when applicable).\n" +
            "- Ignore unsupported SPL pipeline commands; mention limitations briefly in comments if needed.\n" +
            "- Output MUST be valid Sigma YAML only (no markdown).\n\n" +
            `Original SPL:\n${input.rule}\n\n` +
            `Parsed search part (before first |):\n${parsed.search}\n\n` +
            `AST (restricted):\n${astJson}\n\n` +
            `Regex constraints (from pipes):\n${regexJson}\n\n` +
            `Unsupported pipeline commands:\n${unsupportedStr}\n\n` +
            `Parser diagnostics (if any):\n${errorsStr}\n`,
        },
      ],
    });
  }

  if (isFromSigma && backend) {
    // Try pySigma conversion first
    console.log(`[Translator] Using pySigma backend: ${backend}`);

    // Check pySigma availability
    const isHealthy = await checkServiceHealth();
    if (!isHealthy) {
      console.warn("[Translator] ⚠️  pySigma service is not running!");
      console.warn("[Translator] 💡 Tip: Start with 'bun run dev:full' to auto-start all services");
      console.warn("[Translator] 🔄 Falling back to LLM-based translation");

      // Fall back to LLM immediately
      return await translator.invoke({
        messages: [
          {
            role: "user",
            content: `Translate the following rule from ${input.inputFormat} to ${input.outputFormat}: ${input.rule}`,
          },
        ],
      });
    }

    try {
      const queries = await convertWithPySigma(input.rule, backend);
      console.log(`[Translator] ✓ pySigma conversion successful (${queries.length} query/queries)`);

      // Return the converted queries as a formatted response
      return {
        content: queries.length === 1 ? queries[0] : queries.join("\n\n--- OR ---\n\n"),
      };
    } catch (error) {
      // Log the error and fall back to LLM
      console.warn(
        `[Translator] ✗ pySigma conversion failed: ${error instanceof Error ? error.message : String(error)}`
      );
      console.warn("[Translator] Falling back to LLM-based translation");

      if (error instanceof InvalidSigmaRuleError) {
        // If rule is invalid, inform the LLM about the issue
        console.log("[Translator] Using LLM fallback (invalid SIGMA rule)");
        return await translator.invoke({
          messages: [
            {
              role: "user",
              content: `The SIGMA rule has syntax issues: ${error.message}\n\nAttempt to translate this SIGMA rule to ${input.outputFormat} anyway, fixing any syntax issues if possible:\n\n${input.rule}`,
            },
          ],
        });
      }

      if (error instanceof UnsupportedBackendError) {
        // Backend not available, use LLM
        console.log("[Translator] Using LLM fallback (backend not available)");
        return await translator.invoke({
          messages: [
            {
              role: "user",
              content: `Translate the following rule from ${input.inputFormat} to ${input.outputFormat}: ${input.rule}`,
            },
          ],
        });
      }

      // Service unavailable or other error - fall back to LLM
      console.log("[Translator] Using LLM fallback (service error)");
      return await translator.invoke({
        messages: [
          {
            role: "user",
            content: `Translate the following rule from ${input.inputFormat} to ${input.outputFormat}: ${input.rule}`,
          },
        ],
      });
    }
  }

  // For SIEM → SIGMA or SIGMA → SIGMA, use LLM (pySigma doesn't support reverse)
  console.log("[Translator] Using LLM-based translation (pySigma not applicable)");
  return await translator.invoke({
    messages: [
      {
        role: "user",
        content: `Translate the following rule from ${input.inputFormat} to ${input.outputFormat}: ${input.rule}`,
      },
    ],
  });
};

export const translatorTool = tool(
  invokeTranslator,
  {
    name: "translator",
    description:
      "Translate a detection rule between different formats (SIGMA, Splunk SPL, QRadar AQL).",
    schema: z.object({
      rule: z.string().describe("The detection rule to translate."),
      inputFormat: z
        .enum(["SIGMA", "Splunk SPL", "QRadar AQL"])
        .describe("The input format of the detection rule."),
      outputFormat: z
        .enum(["SIGMA", "Splunk SPL", "QRadar AQL"])
        .describe("The output format of the detection rule."),
    }),
  }
);
