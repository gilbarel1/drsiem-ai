/**
 * DrSIEM-AI test harness — CLI entry point.
 *
 * Usage:
 *   bun run test <agent>
 *
 * Agents:
 *   translator | cti | optimizer | ttp | rule-gen
 *
 * With no argument, prints a usage banner listing all available commands
 * and exits 0. Unknown agent → prints the same banner and exits 1.
 *
 * See testing/.env.example for the full list of env vars.
 */

import type { AgentKey } from "./shared/types";

const isTTY = process.stdout.isTTY ?? false;
const bold = isTTY ? "\x1b[1m" : "";
const cyan = isTTY ? "\x1b[36m" : "";
const dim = isTTY ? "\x1b[2m" : "";
const yellow = isTTY ? "\x1b[33m" : "";
const reset = isTTY ? "\x1b[0m" : "";
const orange = isTTY ? "\x1b[38;5;208m" : "";

const AGENT_LOADERS: Record<AgentKey, () => Promise<{ run: () => Promise<number> }>> = {
  translator: () => import("./agents/translator/run"),
  cti: () => import("./agents/cti/run"),
  optimizer: () => import("./agents/optimizer/run"),
  ttp: () => import("./agents/ttp/run"),
  "rule-gen": () => import("./agents/rule-gen/run"),
};

const BANNER = [
  "██████╗ ██████╗ ███████╗██╗███████╗███╗   ███╗       █████╗ ██╗    ████████╗███████╗███████╗████████╗    ██╗  ██╗ █████╗ ██████╗ ███╗   ██╗███████╗███████╗███████╗",
  "██╔══██╗██╔══██╗██╔════╝██║██╔════╝████╗ ████║      ██╔══██╗██║    ╚══██╔══╝██╔════╝██╔════╝╚══██╔══╝    ██║  ██║██╔══██╗██╔══██╗████╗  ██║██╔════╝██╔════╝██╔════╝",
  "██║  ██║██████╔╝███████╗██║█████╗  ██╔████╔██║█████╗███████║██║       ██║   █████╗  ███████╗   ██║       ███████║███████║██████╔╝██╔██╗ ██║█████╗  ███████╗███████╗",
  "██║  ██║██╔══██╗╚════██║██║██╔══╝  ██║╚██╔╝██║╚════╝██╔══██║██║       ██║   ██╔══╝  ╚════██║   ██║       ██╔══██║██╔══██║██╔══██╗██║╚██╗██║██╔══╝  ╚════██║╚════██║",
  "██████╔╝██║  ██║███████║██║███████╗██║ ╚═╝ ██║      ██║  ██║██║       ██║   ███████╗███████║   ██║       ██║  ██║██║  ██║██║  ██║██║ ╚████║███████╗███████║███████║",
  "╚═════╝ ╚═╝  ╚═╝╚══════╝╚═╝╚══════╝╚═╝     ╚═╝      ╚═╝  ╚═╝╚═╝       ╚═╝   ╚══════╝╚══════╝   ╚═╝       ╚═╝  ╚═╝╚═╝  ╚═╝╚═╝  ╚═╝╚═╝  ╚═══╝╚══════╝╚══════╝╚══════╝",
];

function printUsage(): void {
  console.log();
  for (const line of BANNER) {
    console.log(`${bold}${cyan}${line}${reset}`);
  }
  console.log();
  console.log(`${bold}Available agent tests:${reset}`);
  console.log(
    `  ${bold}bun run test translator${reset}   ${dim}# SIGMA -> Splunk translation (sigma_to_splunk_dataset.xlsx)${reset}`
  );
  console.log(
    `  ${bold}bun run test cti${reset}          ${dim}# CTI report -> SIGMA rule    (cti_rules_dataset.jsonl)${reset}`
  );
  console.log(
    `  ${bold}bun run test optimizer${reset}    ${dim}# Rule deduplication decision (optimization_dataset.xlsx)${reset}`
  );
  console.log(
    `  ${bold}bun run test ttp${reset}          ${dim}# MITRE ATT&CK mapping        (rules_test.csv)${reset}`
  );
  console.log(
    `  ${bold}bun run test rule-gen${reset}     ${dim}# SIGMA generation            (rules_test.csv)${reset}`
  );
  console.log();
  console.log(
    `${dim}Common env vars: TEST_IDS, TEST_LIMIT, CONCURRENCY, OPENROUTER_API_KEY${reset}`
  );
  console.log(`${dim}See testing/.env.example for the full list.${reset}`);
  console.log();
}

function isAgentKey(s: string): s is AgentKey {
  return s in AGENT_LOADERS;
}

async function main(): Promise<number> {
  const arg = (process.argv[2] ?? "").trim();

  if (!arg) {
    printUsage();
    return 0;
  }

  if (!isAgentKey(arg)) {
    console.log(`${yellow}Unknown agent "${arg}".${reset}`);
    printUsage();
    return 1;
  }

  const mod = await AGENT_LOADERS[arg]();
  return mod.run();
}

main()
  .then((code) => process.exit(code))
  .catch((err) => {
    console.error("Unexpected error:", err);
    process.exit(2);
  });
