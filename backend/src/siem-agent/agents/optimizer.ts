import { openrouter } from "@openrouter/ai-sdk-provider";
import { cosineSimilarity, tool, ToolLoopAgent } from "ai";
import { z } from "zod/v4";
import {
    streamSubagent,
    subagentOutputSchema,
    type AgentEvent,
    type SubagentStreamOutput,
    type TextEvent,
} from "../utils/streamSubagent";

// ── EMBEDDING HELPER ──────────────────────────────────────────────────────────
// Calls the OpenRouter embeddings REST API directly, bypassing ai SDK's
// embedMany wrapper which crashes when the provider omits the warnings field.
async function getEmbeddings(texts: string[]): Promise<number[][]> {
    const response = await fetch("https://openrouter.ai/api/v1/embeddings", {
        method: "POST",
        headers: {
            Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            model: "openai/text-embedding-3-small",
            input: texts,
        }),
    });

    if (!response.ok) {
        throw new Error(`Embeddings API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json() as { data: Array<{ embedding: number[]; index: number }> };
    return data.data
        .sort((a, b) => a.index - b.index)
        .map((d) => d.embedding);
}

// ── PIPELINE STAGE RUNNER ─────────────────────────────────────────────────────
// Runs a subagent, merges its events into a shared accumulator so the frontend
// always receives the full picture (all stages so far), and returns the stage's
// plain text for use as context in the next stage's prompt.
async function* runPipelineStage(
    allEvents: AgentEvent[],
    agent: ToolLoopAgent<never, any, any>,
    header: string,
    prompt: string,
): AsyncGenerator<SubagentStreamOutput, string, unknown> {
    allEvents.push({ type: "text", text: header });
    yield { status: "streaming" as const, events: [...allEvents] };

    const subGen = streamSubagent(agent, prompt);
    let stageEvents: AgentEvent[] = [];

    while (true) {
        const iter = await subGen.next();
        if (iter.done) {
            if (iter.value) stageEvents = iter.value.events;
            break;
        }
        stageEvents = iter.value.events;
        yield { status: "streaming" as const, events: [...allEvents, ...stageEvents] };
    }

    allEvents.push(...stageEvents);

    return stageEvents
        .filter((e): e is TextEvent => e.type === "text")
        .map((e) => e.text)
        .join("");
}

// ── STAGE 2: Hierarchical Dependency Recognition ─────────────────────────────
const hierarchicalAgent = new ToolLoopAgent({
    model: openrouter("google/gemini-3-flash-preview"),
    instructions:
        "You are a cybersecurity expert specializing in SIEM detection rules in production environments.\n\n" +
        "TASK: Determine the hierarchical dependency relationship between two detection rules.\n\n" +
        "CLASSIFICATION RULES:\n" +
        "- Different platforms/providers with no hierarchical progression (e.g., Linux vs Windows, GCP vs AWS) → **INDEPENDENT**\n" +
        "- Different applications at the same abstraction level (e.g., Azure AD vs O365) → **INDEPENDENT**\n" +
        "- Different actions or opposing purposes (e.g., enabling vs disabling) → **INDEPENDENT**\n" +
        "- One rule is a specific instance of the other, or there is a clear specific→generic progression → **DEPENDENT**\n\n" +
        "Provide a brief analysis explaining your reasoning, then end with this exact JSON block:\n" +
        "```json\n" +
        '{ "category": "Independent or Dependent", "details": "Your explanation here" }\n' +
        "```",
});

// ── STAGE 3: Coverage, Performance & False Positive Analysis ─────────────────
const coverageAgent = new ToolLoopAgent({
    model: openrouter("google/gemini-3-flash-preview"),
    instructions:
        "You are a cybersecurity expert specializing in SIEM detection rules in high-volume production environments.\n\n" +
        "TASK: Perform a 3-dimension comparative analysis of two detection rules.\n\n" +
        "DIMENSION 1 — COVERAGE (score each 1–5):\n" +
        "  • Data Sources & Event Type Breadth: range of relevant sources and event types covered\n" +
        "  • Behavioral Pattern Detection: static/signature-based (1) → dynamic/anomaly-based (5)\n" +
        "  • Context Enrichment: no enrichment (1) → rich contextual correlation (5)\n" +
        "  • Detection Scenario Scope: narrow single-scenario (1) → broad multi-scenario (5)\n" +
        "  → Coverage Winner: rule with broader detection scope and better pattern recognition\n\n" +
        "DIMENSION 2 — PERFORMANCE:\n" +
        "  • Search command efficiency (avoid expensive joins/lookups)\n" +
        "  • Data model utilization (indexed/datamodel access = efficient; raw search = expensive)\n" +
        "  • Statistical operation overhead\n" +
        "  • Overall resource cost at production scale\n" +
        "  → Performance Winner: rule with lower computational overhead\n\n" +
        "DIMENSION 3 — FALSE POSITIVE HANDLING:\n" +
        "  • Threshold and baseline logic quality\n" +
        "  • Filter and exclusion mechanism precision\n" +
        "  • Alert condition tightness\n" +
        "  • Balance between blind spots (too narrow) vs. noise (too broad)\n" +
        "  → FP Winner: rule with superior validation and most precise alert conditions\n\n" +
        "Provide your analysis, then end with this exact JSON block:\n" +
        "```json\n" +
        '{ "Better Coverage": "Rule A or Rule B", "Faster Execution Time": "Rule A or Rule B", "Less False Positives Generation": "Rule A or Rule B", "Analysis": { "coverage_details": "...", "performance_details": "...", "false_positive_details": "..." } }\n' +
        "```",
});

// ── STAGE 4: Final Priority-Based Recommendation ─────────────────────────────
const recommendationAgent = new ToolLoopAgent({
    model: openrouter("google/gemini-3-flash-preview"),
    instructions:
        "You are a cybersecurity expert specializing in SIEM detection rule optimization.\n\n" +
        "TASK: Make a final recommendation by applying priority-based decision logic to the analysis results provided.\n\n" +
        "PRIORITY RULES — apply in strict order:\n" +
        "1. If one rule wins BOTH Coverage AND False Positives → Keep that rule\n" +
        "2. If rules split (one wins Coverage, the other wins False Positives) → Prefer the rule with BETTER COVERAGE to minimize security blind spots\n" +
        "3. If the hierarchical analysis found DEPENDENT rules → Keep the broader/more general rule\n" +
        "4. If rules are genuinely complementary with distinct, non-overlapping scopes → Keep both rules\n\n" +
        "Explain which priority rule applied and why, then end with this exact JSON block:\n" +
        "```json\n" +
        '{ "recommended_action": "Keep Rule A or Keep Rule B or Keep both rules" }\n' +
        "```",
});

// ── OPTIMIZER TOOL ────────────────────────────────────────────────────────────
export const optimizerAgentTool = tool({
    description:
        "Checks two SIEM detection rules for logical redundancy using a 4-stage analysis pipeline: " +
        "(1) Vector Math similarity gate, (2) Hierarchical Dependency Recognition, " +
        "(3) Coverage, Performance & False-Positive Analysis, (4) Priority-based Final Recommendation. " +
        "Use this when a user wants to compare, deduplicate, or optimize their detection rule library. " +
        "Provide each rule in full — do not summarize or truncate them.",
    inputSchema: z.object({
        ruleA: z.string().describe("The full content of the first detection rule."),
        ruleB: z.string().describe("The full content of the second detection rule."),
        ruleFormat: z
            .enum(["SIGMA", "Splunk SPL", "QRadar AQL"])
            .describe("The format of the detection rules being compared."),
    }),
    outputSchema: subagentOutputSchema,
    execute: async function* (input) {
        console.log(`[ORCHESTRATOR] Delegating to optimizer agent (format: ${input.ruleFormat})`);
        console.log("[OPTIMIZER] Stage 1 — computing cosine similarity");
        let similarityScore = 0;

        // ── Stage 1: Math — Vector Similarity ───────────────────────────────
        try {
            const [vecA, vecB] = await getEmbeddings([input.ruleA, input.ruleB]);
            if (vecA && vecB) {
                similarityScore = cosineSimilarity(vecA, vecB);
                console.log(`[OPTIMIZER] Math similarity score: ${similarityScore.toFixed(4)}`);
            }
        } catch (e) {
            console.error(`[OPTIMIZER] Embeddings API failed, defaulting similarity to 0: ${e instanceof Error ? e.message : String(e)}`);
        }

        // Fast path — rules are mathematically distinct, skip full AI pipeline
        if (similarityScore < 0.45) {
            console.log("[OPTIMIZER] Fast-path: rules mathematically distinct (score < 0.45), skipping full AI pipeline");
            const fastResult: SubagentStreamOutput = {
                status: "complete",
                events: [{
                    type: "text",
                    text: [
                        "## ⚡ Stage 1 — Math Similarity Check",
                        "",
                        `**Math Similarity Score:** ${similarityScore.toFixed(4)}`,
                        "**Result:** Rules are mathematically distinct — vectors do not align.",
                        "**Recommended Action:** ✅ Keep both rules — no further analysis required.",
                    ].join("\n"),
                }],
            };
            yield fastResult;
            return fastResult;
        }

        // Shared accumulator — every yield always contains ALL events so far,
        // giving the frontend a coherent, ever-growing view of the full pipeline.
        const allEvents: AgentEvent[] = [];

        allEvents.push({
            type: "text",
            text: [
                "## 🔢 Stage 1 — Math Similarity Check",
                "",
                `**Math Similarity Score:** ${similarityScore.toFixed(4)}`,
                "**Result:** Rules are semantically similar — proceeding with 3-stage AI analysis.",
            ].join("\n"),
        });
        yield { status: "streaming" as const, events: [...allEvents] };

        // Pre-build the shared rules block to avoid repetition in each prompt
        const rulesBlock = [
            "--- RULE A ---",
            input.ruleA,
            "",
            "--- RULE B ---",
            input.ruleB,
        ].join("\n");

        // ── Stage 2: Hierarchical Dependency ────────────────────────────────
        console.log("[OPTIMIZER] Stage 2 — hierarchical dependency analysis");
        const stage2Text = yield* runPipelineStage(
            allEvents,
            hierarchicalAgent,
            "\n\n---\n\n## 🔗 Stage 2 — Hierarchical Dependency Recognition\n\n",
            [
                `[Context] Math Similarity Score: ${similarityScore.toFixed(4)} | Format: ${input.ruleFormat}`,
                "",
                "Determine whether Rule A and Rule B share a Dependent or Independent hierarchical relationship.",
                "",
                rulesBlock,
            ].join("\n"),
        );

        // ── Stage 3: Coverage, Performance & FP ─────────────────────────────
        console.log("[OPTIMIZER] Stage 3 — coverage, performance & false-positive analysis");
        const stage3Text = yield* runPipelineStage(
            allEvents,
            coverageAgent,
            "\n\n---\n\n## 📊 Stage 3 — Coverage, Performance & False Positive Analysis\n\n",
            [
                `[Context] Math Similarity Score: ${similarityScore.toFixed(4)} | Format: ${input.ruleFormat}`,
                "",
                "[Stage 2 — Hierarchical Dependency Result]",
                stage2Text,
                "",
                "Now perform the 3-dimension comparative analysis for Rule A and Rule B.",
                "",
                rulesBlock,
            ].join("\n"),
        );

        // ── Stage 4: Final Priority-Based Recommendation ─────────────────────
        console.log("[OPTIMIZER] Stage 4 — generating final recommendation");
        yield* runPipelineStage(
            allEvents,
            recommendationAgent,
            "\n\n---\n\n## 🏁 Stage 4 — Final Recommendation\n\n",
            [
                "Apply the priority-based decision logic to produce a final recommendation.",
                "",
                "[Stage 2 — Hierarchical Dependency Result]",
                stage2Text,
                "",
                "[Stage 3 — Coverage, Performance & FP Analysis Result]",
                stage3Text,
            ].join("\n"),
        );

        return { status: "complete" as const, events: allEvents };
    },
});