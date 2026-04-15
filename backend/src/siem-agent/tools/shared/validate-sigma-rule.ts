import { tool } from "ai";
import path from "path";
import { z } from "zod/v4";

const scriptsDir = process.env.PYSIGMA_SCRIPTS_DIR?.trim()
    || path.resolve(process.cwd(), "pysigma");
const scriptPath = path.join(scriptsDir, "validate_sigma.py");
const pythonPath = process.env.PYTHON_PATH?.trim() || "python";

async function runValidation(rule: string): Promise<string> {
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
        const message = stderr.trim() || stdout.trim() || "Unknown validation error";
        throw new Error(message);
    }

    return stdout.trim();
}

export const validateSigmaRule = tool({
    description:
        "Validate a Sigma rule (YAML) for syntactic correctness using pySigma. " +
        "Supports both simple detection rules and multi-document correlation rules (separated by '---'). " +
        "Returns a success message if the rule is valid, or a detailed error if it is not. " +
        "Always call this tool after generating a rule and fix any reported errors before returning the rule.",
    inputSchema: z.object({
        rule: z.string().describe(
            "The complete Sigma rule YAML to validate. " +
            "For correlation rules, include both documents separated by '---'."
        ),
    }),
    execute: async (input) => {
        try {
            console.log("validateSigmaRule tool input length:", input.rule.length);
            const message = await runValidation(input.rule);
            console.log("validateSigmaRule tool result:", message);
            return { valid: true, message };
        } catch (error: any) {
            console.error("validateSigmaRule tool error:", error);
            return { valid: false, error: error.message };
        }
    },
});
