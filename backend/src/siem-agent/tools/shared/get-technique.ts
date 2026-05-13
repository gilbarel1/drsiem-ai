import { tool } from "ai";
import { CloudClient } from "chromadb";
import { z } from "zod/v4";

const client = new CloudClient({
    apiKey: process.env.CHROMA_API_KEY,
    tenant: process.env.CHROMA_TENANT,
    database: process.env.CHROMA_DATABASE,
  });
  
  const getTechniquesByKeywords = async (input: { keywords: string[] }) => {
    console.log(`[MITRE] Searching techniques for ${input.keywords.length} keyword(s): ${input.keywords.join(', ')}`);
    const collection = await client.getCollection({
      name: "techniques",
    });

    const results = await collection.query({
      queryTexts: input.keywords,
      nResults: 5,
    });

    const formattedResults =
      results.ids[0]?.map((id, index) => ({
        distance: results.distances[0]?.[index] ?? 0,
        id,
        name: results.documents[0]?.[index] ?? "",
        description: results.metadatas[0]?.[index]?.description ?? "",
      })) ?? [];
    console.log(`[MITRE] Found ${formattedResults.length} matched techniques: ${formattedResults.map(r => r.id).join(', ') || 'none'}`);
    return formattedResults;
  };

  export const getTechnique = tool({
    description: "Search for security techniques from MITRE ATT&CK based on a list of keywords using a vector database.",
    inputSchema: z.object({
      keywords: z.array(z.string()).describe("A list of keywords to search for in the techniques database."),
    }),
    execute: async (input) => {
      return await getTechniquesByKeywords(input);
    },
  });