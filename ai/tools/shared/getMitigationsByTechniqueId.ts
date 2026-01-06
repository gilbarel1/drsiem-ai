import {
  DataSourceRegistration,
  loadDataModel,
  registerDataSource,
} from "@mitre-attack/attack-data-model";
import { tool } from "@langchain/core/tools";
import path from "node:path";
import { z } from "zod";

interface Mitigation {
  id: string;
  name: string;
  description: string;
}

let dataModelUuid: string | null = null;

async function initializeDataModel(): Promise<string> {
  if (dataModelUuid) {
    return dataModelUuid;
  }

  const filePath = path.resolve(
    import.meta.dirname,
    "../../../lib/enterprise-attack.json"
  );

  const dataSource = new DataSourceRegistration({
    source: "file",
    path: filePath,
    parsingMode: "relaxed",
  });

  // Temporarily suppress console output during data loading
  // The library logs validation warnings and status messages that we want to ignore
  const originalWarn = console.warn;
  const originalLog = console.log;
  console.warn = () => {};
  console.log = () => {};
  try {
    dataModelUuid = await registerDataSource(dataSource);
  } finally {
    console.warn = originalWarn;
    console.log = originalLog;
  }
  return dataModelUuid;
}

const getMitigationsByTechniqueId = async (input: {
  techniqueId: string;
}): Promise<Mitigation[] | { error: string }> => {
  console.log("getMitigationsByTechniqueId", input);
  const { techniqueId } = input;

  const normalizedId = techniqueId.toUpperCase();

  const uuid = await initializeDataModel();
  const model = loadDataModel(uuid);

  const technique = model.techniques.find((t) =>
    t.external_references.some(
      (ref) =>
        ref.source_name === "mitre-attack" && ref.external_id === normalizedId
    )
  );

  if (!technique) {
    return {
      error: `Technique with ID ${normalizedId} not found in MITRE ATT&CK database`,
    };
  }

  const mitigations = technique.getMitigations().map((mitigation) => ({
    id:
      mitigation.external_references.find(
        (ref) => ref.source_name === "mitre-attack"
      )?.external_id ?? "Unknown",
    name: mitigation.name,
    description: mitigation.description,
  }));

  return mitigations;
};

export const getMitigationsByTechniqueIdTool = tool(
  getMitigationsByTechniqueId,
  {
    name: "get_mitigations_by_technique_id",
    description:
      "Get the mitigations for a specific MITRE ATT&CK technique by its ID. Returns a list of mitigations with their IDs, names, and descriptions. Use the 'get_techniques' tool first to search for techniques by keywords and obtain the technique ID before calling this tool.",
    schema: z.object({
      techniqueId: z
        .string()
        .describe(
          "The MITRE ATT&CK technique ID (e.g., T1098, T1059, T1059.001). Obtain this ID from the 'get_techniques' tool."
        ),
    }),
  }
);


