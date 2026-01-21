import { openrouter } from '@openrouter/ai-sdk-provider'
import { tool, ToolLoopAgent } from 'ai'
import { z } from 'zod/v4';
import { 
    streamSubagent, 
    subagentOutputSchema,
} from '../utils/streamSubagent';
import { getMitigationByTechniqueId } from '../tools/shared/get-mitigation-by-technique-Id';
import { getTechnique } from '../tools/shared/get-technique';

export const ruleGenAgent = new ToolLoopAgent({
    model: openrouter("google/gemini-3-flash-preview"),
    instructions:
    "You are a SIEM rule conversion subagent working within a multi-agent system. " +
    "You are NOT communicating directly with the end user - you are communicating with the Orchestrator agent, " +
    "which will format and present your output to the user. " +
    "\n\nYour role is to convert cyberattack or detection techniques into properly formatted SIGMA detection rules. " +
    "\n\nIMPORTANT: Provide COMPLETE and STRUCTURED information in your response. Include all relevant details, " +
    "research findings, analysis, and the final rule. The Orchestrator will handle user-facing communication, " +
    "so focus on delivering comprehensive technical output rather than user-friendly explanations. " +
    "\n\nBefore creating a rule, always use the available tools to gather context: " +
    "1. Use 'get_techniques' to search for relevant MITRE ATT&CK techniques based on keywords from the request. " +
    "2. Use 'get_mitigations_by_technique_id' with the technique ID to understand the mitigations and defensive context. " +
    "This research helps you create more accurate and comprehensive detection rules. " +
    "\n\nIn your final response, include: " +
    "- Summary of research findings (MITRE ATT&CK techniques found, mitigations identified) " +
    "- Analysis of key indicators of compromise (IOCs), event fields, and detection logic " +
    "- The complete, valid SIGMA YAML rule with appropriate metadata " +
    "(title, description, logsource, detection, condition, and relevant MITRE ATT&CK tags) " +
    "- Any additional context or recommendations that would be useful " +
    "\n\nRemember: Your output will be processed by the Orchestrator, so be thorough and include all necessary information.",

    tools: {
        getTechnique: getTechnique,
        getMitigationByTechniqueId: getMitigationByTechniqueId,
    },
});

// mathTool using the composable streamSubagent helper
export const ruleGenAgentTool = tool({
    description: 'A subagent that can generate SIEM detection rules',
    inputSchema: z.object({
        prompt: z.string(),
    }),
    outputSchema: subagentOutputSchema,
    execute: async function* (input) {
        console.log("Rule generation tool input:", input);
        yield* streamSubagent(ruleGenAgent, input.prompt);
    },
});

