import { tool } from "ai";
import path from "path";
import { z } from "zod/v4";

const scriptsDir = process.env.PYSIGMA_SCRIPTS_DIR?.trim()
    || path.resolve(process.cwd(), "pysigma");
const scriptPath = path.join(scriptsDir, "translate_sigma_qradar.py");
const pythonPath = process.env.PYSIGMA_QRADAR_PYTHON?.trim() || "python";

async function runQRadarPySigma(rule: string): Promise<string> {
    const proc = Bun.spawn([pythonPath, scriptPath], {
        stdin: "pipe",
        stdout: "pipe",
        stderr: "pipe",
    });

    await proc.stdin.write(rule);
    proc.stdin.end();

    const [stdout, stderr] = await Promise.all([
        new Response(proc.stdout).text(),
        new Response(proc.stderr).text(),
    ]);

    const exitCode = await proc.exited;
    if (exitCode !== 0) {
        const message = stderr.trim() || stdout.trim() || "Unknown error";
        throw new Error(`pySigma QRadar translation failed (exit ${exitCode}): ${message}`);
    }

    return stdout.trim();
}

export const translateSigmaToQRadar = tool({
    description: "Translate a Sigma rule (YAML) into a QRadar AQL query using pySigma.",
    inputSchema: z.object({
        rule: z.string().describe("The Sigma rule YAML to translate."),
    }),
    execute: async (input) => {
        try {
            console.log(`[TRANSLATOR/QRADAR] Translating Sigma rule to AQL (${input.rule.length} chars)`);
            const aql = await runQRadarPySigma(input.rule);
            console.log(`[TRANSLATOR/QRADAR] Translation complete (${aql.length} chars)`);
            return { aql };
        } catch (error: any) {
            console.error(`[TRANSLATOR/QRADAR] Translation failed: ${error.message}`);
            return { error: error.message };
        }
    },
});
