import { CloudClient } from "chromadb";
import { tool } from "langchain";
import { z } from "zod";

const client = new CloudClient({
  apiKey: process.env.CHROMA_API_KEY,
  tenant: process.env.CHROMA_TENANT,
  database: process.env.CHROMA_DATABASE,
});

const getTechniquesByKeywords = async (input: { keywords: string[] }) => {
  console.log("getTechniquesByKeywords", input);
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

  return formattedResults;
};

export const getTechniquesTool = tool(getTechniquesByKeywords, {
  name: "get_techniques",
  description: "Search for security techniques from MITRE ATT&CK based on a list of keywords using a vector database.",
  schema: z.object({
    keywords: z.array(z.string()).describe("A list of keywords to search for in the techniques database."),
  }),
});

