import { tool } from "ai";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";

interface Mitigation {
  id: string;
  name: string;
  description: string;
}

interface ExternalReference {
  source_name?: string;
  external_id?: string;
}

interface AttackObject {
  id?: string;
  type?: string;
  name?: string;
  description?: string;
  revoked?: boolean;
  x_mitre_deprecated?: boolean;
  external_references?: ExternalReference[];
  relationship_type?: string;
  source_ref?: string;
  target_ref?: string;
}

interface AttackBundle {
  objects?: AttackObject[];
}

interface MitigationIndex {
  mitigationIdsByTechniqueId: Map<string, string[]>;
  mitigationsById: Map<string, Mitigation>;
}

let mitigationIndexPromise: Promise<MitigationIndex> | null = null;

function getMitreAttackExternalId(
  externalReferences: ExternalReference[] | undefined
): string | null {
  return (
    externalReferences?.find((ref) => ref.source_name === "mitre-attack")
      ?.external_id ?? null
  );
}

async function loadMitigationIndex(): Promise<MitigationIndex> {
  if (mitigationIndexPromise) {
    return mitigationIndexPromise;
  }

  mitigationIndexPromise = (async () => {
    const filePath = path.resolve(
      import.meta.dirname,
      "../../enterprise-attack.json"
    );
    const fileContents = await readFile(filePath, "utf-8");
    const bundle = JSON.parse(fileContents) as AttackBundle;
    const objects = bundle.objects ?? [];

    const techniqueStixIdByExternalId = new Map<string, string>();
    const mitigationIdsByTechniqueStixId = new Map<string, string[]>();
    const mitigationsById = new Map<string, Mitigation>();

    for (const object of objects) {
      if (object.revoked || object.x_mitre_deprecated) {
        continue;
      }

      if (object.type === "attack-pattern" && object.id) {
        const externalId = getMitreAttackExternalId(object.external_references);

        if (externalId) {
          techniqueStixIdByExternalId.set(externalId.toUpperCase(), object.id);
        }
      }

      if (object.type === "course-of-action" && object.id) {
        mitigationsById.set(object.id, {
          id: getMitreAttackExternalId(object.external_references) ?? "Unknown",
          name: object.name ?? "Unknown",
          description: object.description ?? "",
        });
      }

      if (
        object.type === "relationship" &&
        object.relationship_type === "mitigates" &&
        object.source_ref &&
        object.target_ref
      ) {
        const mitigationIds =
          mitigationIdsByTechniqueStixId.get(object.target_ref) ?? [];
        mitigationIds.push(object.source_ref);
        mitigationIdsByTechniqueStixId.set(object.target_ref, mitigationIds);
      }
    }

    const mitigationIdsByTechniqueId = new Map<string, string[]>();

    for (const [externalId, techniqueStixId] of techniqueStixIdByExternalId) {
      mitigationIdsByTechniqueId.set(
        externalId,
        mitigationIdsByTechniqueStixId.get(techniqueStixId) ?? []
      );
    }

    return {
      mitigationIdsByTechniqueId,
      mitigationsById,
    };
  })();

  return mitigationIndexPromise;
}

const getMitigationsByTechniqueId = async (input: {
  techniqueId: string;
}): Promise<Mitigation[] | { error: string }> => {
  const { techniqueId } = input;
  const normalizedId = techniqueId.toUpperCase();
  console.log(`[MITRE] Retrieving mitigations for technique ${normalizedId}`);

  const index = await loadMitigationIndex();
  const mitigationIds = index.mitigationIdsByTechniqueId.get(normalizedId);

  if (!mitigationIds) {
    console.warn(`[MITRE] Technique ${normalizedId} not found in ATT&CK database`);
    return {
      error: `Technique with ID ${normalizedId} not found in MITRE ATT&CK database`,
    };
  }

  const mitigations = mitigationIds
    .map((mitigationId) => index.mitigationsById.get(mitigationId))
    .filter((mitigation): mitigation is Mitigation => mitigation !== undefined);

  console.log(`[MITRE] Found ${mitigations.length} mitigations for ${normalizedId}`);
  return mitigations;
};

export const getMitigationByTechniqueId = tool({
  description:
    "Get the mitigations for a specific MITRE ATT&CK technique by its ID. Returns a list of mitigations with their IDs, names, and descriptions. Use the 'get_techniques' tool first to search for techniques by keywords and obtain the technique ID before calling this tool.",
  inputSchema: z.object({
    techniqueId: z
      .string()
      .describe(
        "The MITRE ATT&CK technique ID (e.g., T1098, T1059, T1059.001). Obtain this ID from the 'get_techniques' tool."
      ),
  }),
  execute: async (input) => {
    return await getMitigationsByTechniqueId(input);
  },
});
