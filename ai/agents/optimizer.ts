import { ChatOpenAI, OpenAIEmbeddings } from "@langchain/openai";
import { createAgent, tool } from "langchain"; // Your custom wrapper
import { z } from "zod";

// --- CONFIGURATION ---
const model = new ChatOpenAI({
  modelName: "xiaomi/mimo-v2-flash:free", // or your preferred model
  streaming: true,
  apiKey: process.env.OPENROUTER_API_KEY,
  modelKwargs: {
    tool_choice: "auto",
  },
  configuration: {
    baseURL: "https://openrouter.ai/api/v1",
  },
});

const embeddings = new OpenAIEmbeddings({
  modelName: "text-embedding-3-small", 
  apiKey: process.env.OPENROUTER_API_KEY,
  configuration: { baseURL: "https://openrouter.ai/api/v1" },
});

// --- HELPER: Native Cosine Similarity ---
function calculateCosineSimilarity(vecA: number[], vecB: number[]): number {
  const dotProduct = vecA.reduce((sum, val, i) => sum + val * vecB[i], 0);
  const magnitudeA = Math.sqrt(vecA.reduce((sum, val) => sum + val * val, 0));
  const magnitudeB = Math.sqrt(vecB.reduce((sum, val) => sum + val * val, 0));
  if (magnitudeA === 0 || magnitudeB === 0) return 0;
  return dotProduct / (magnitudeA * magnitudeB);
}

// --- DEFINE THE STRUCTURED OUTPUT (The "TTP Pattern") ---
const optimizerSchema = z.object({
  executionMode: z.string().describe("Method used: 'Fast Check (Math)' or 'Hybrid Analysis (Math + AI)'."),
  mathScore: z.number().describe("The vector similarity score (0.0 to 1.0)."),
  logicComparison: z.string().describe("Brief analysis of the logic differences/similarities."),
  redundancyScore: z.number().min(1).max(5).describe("1=Distinct, 5=Redundant."),
  verdict: z.string().describe("Recommendation: 'Keep both', 'Merge', or 'Delete one'."),
  improvementSuggestion: z.string().optional().describe("Optional tip to improve the rules (if applicable)."),
});

// --- CREATE THE AGENT ---
export const optimizerAgent = createAgent({
  model: model,
  systemPrompt:
    "You are a Senior SIEM Logic Analyst. " +
    "Your task is to Compare two detection rules and determine if they are redundant.\n" +
    "We have already calculated a Vector Similarity Score for you—use it as a hint, but rely on LOGIC.\n\n" +
    "INSTRUCTIONS:\n" +
    "1. Analyze the logic (Event IDs, fields, selection criteria).\n" +
    "2. Determine if they detect the same attack in the same way.\n" +
    "3. Fill the response schema strictly.",
  responseFormat: optimizerSchema, // <--- This forces the JSON structure
});

// --- MAIN FUNCTION ---
const invokeOptimizer = async (input: { ruleA: string; ruleB: string; ruleFormat: string }) => {
  let similarityScore = 0;
  
  // 1. Run Math Check
  try {
    const [vectorA, vectorB] = await embeddings.embedDocuments([input.ruleA, input.ruleB]);
    similarityScore = calculateCosineSimilarity(vectorA, vectorB);
  } catch (e) {
    console.error("Embedding failed, defaulting score to 0");
  }

  // 2. FAST EXIT (Skip AI if totally different)
  if (similarityScore < 0.45) {
    // We return the same structure MANUALLY, saving tokens/time
    return {
      executionMode: "⚡ Fast Check (Math Only)",
      mathScore: parseFloat(similarityScore.toFixed(4)),
      logicComparison: "Rules are mathematically distinct (vectors do not align). Logic analysis skipped.",
      redundancyScore: 1,
      verdict: "Keep both",
      improvementSuggestion: "None needed.",
    };
  }

  // 3. HYBRID ANALYSIS (Invoke AI)
  // We pass the math score in the prompt so the AI knows about it
  return await optimizerAgent.invoke({
    messages: [
      {
        role: "user",
        content: `
        [Context] Math Similarity Score: ${similarityScore.toFixed(4)}

        Compare these ${input.ruleFormat} rules:
        --- RULE A ---
        ${input.ruleA}
        
        --- RULE B ---
        ${input.ruleB}
        `,
      },
    ],
    // In your custom createAgent, this might be handled automatically, 
    // but typically we ensure the schema is applied here or in the agent definition.
  });
};

// --- TOOL EXPORT ---
export const optimizerTool = tool(invokeOptimizer, {
  name: "optimizer",
  description: "Checks two detection rules for logical redundancy using Vector Math and AI Analysis.",
  schema: z.object({
    ruleA: z.string().describe("The first detection rule."),
    ruleB: z.string().describe("The second detection rule."),
    ruleFormat: z.enum(["SIGMA", "Splunk SPL", "QRadar AQL"]),
  }),
});