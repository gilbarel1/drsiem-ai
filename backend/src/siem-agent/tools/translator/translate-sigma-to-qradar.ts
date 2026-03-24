import { tool } from "ai";
import { fileURLToPath } from "url";
import { z } from "zod/v4";

const scriptPath = fileURLToPath(
    new URL("./translate_sigma_qradar.py", import.meta.url)
);

async function resolveQRadarPython(): Promise<string> {
    const override = process.env.PYSIGMA_QRADAR_PYTHON;
    if (override) return override;

    for (const candidate of ["python3", "python"]) {
        try {
            const probe = Bun.spawn([candidate, "--version"], {
                stdout: "pipe",
                stderr: "pipe",
            });
            const code = await probe.exited;
            if (code === 0) return candidate;
        } catch {
            // executable not found, try next candidate
        }
    }
    throw new Error(
        "No Python interpreter found for QRadar. Set PYSIGMA_QRADAR_PYTHON in your .env or add Python to your PATH."
    );
}

async function runQRadarPySigma(rule: string): Promise<string> {
    const python = await resolveQRadarPython();
    const proc = Bun.spawn([python, scriptPath], {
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
            console.log("translateSigmaToQRadar tool input:", input);
            const aql = await runQRadarPySigma(input.rule);
            console.log("translateSigmaToQRadar tool output:", aql);
            return { aql };
        } catch (error: any) {
            console.error("translateSigmaToQRadar tool error:", error);
            return { error: error.message };
        }
    },
});
