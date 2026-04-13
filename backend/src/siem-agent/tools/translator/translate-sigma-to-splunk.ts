import { tool } from "ai";
import { fileURLToPath } from "url";
import { z } from "zod/v4";

const scriptPath = fileURLToPath(
    new URL("./translate_sigma.py", import.meta.url)
);
const pythonPath = process.env.PYTHON_PATH?.trim() || "python";

async function runPySigma(rule: string): Promise<string> {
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
        throw new Error(`pySigma translation failed (exit ${exitCode}): ${message}`);
    }

    return stdout.trim();
}

export const translateSigmaToSplunk = tool({
    description: "Translate a Sigma rule (YAML) into Splunk SPL using pySigma.",
    inputSchema: z.object({
        rule: z.string().describe("The Sigma rule YAML to translate."),
    }),
    execute: async (input) => {
        try {
            console.log("translateSigmaToSplunk tool input:", input);
            const splunk = await runPySigma(input.rule);
            console.log("translateSigmaToSplunk tool output:", splunk);
            return { splunk };
        } catch (error: any) {
            console.error("translateSigmaToSplunk tool error:", error);
            return { error: error.message };
        }
    },
});

