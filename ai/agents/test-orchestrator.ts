import { HumanMessage, SystemMessage } from "langchain";
import { orchestrator } from "./orchestrator";

// ======= TESTING THE ORCHESTRATOR AND TECHNIQUE TO SIGMA AGENTS =======

const testTechnique = `(index=windows OR index=win) sourcetype="WinEventLog:*"
(Image="*\\powershell.exe" OR Process_Path="*\\powershell.exe")
CommandLine="*-enc*"`;

console.log("=== TEST TECHNIQUE (input) ===");
console.log(testTechnique);
console.log("=============================\n");

const result = await orchestrator.invoke({
  messages: [
    new SystemMessage("You are a helpful assistant for SOC analysts and SIEM engineers."),
    new HumanMessage(
      // Adjust this prompt to match what your orchestrator expects.
      // For example: "Convert this attack technique to a SIGMA rule."
      "Convert the following attack technique into a SIGMA rule. Provide a full, syntactically-correct SIGMA YAML rule, including metadata, logsource, detection, and condition:\n\n" +
        testTechnique
    ),
  ],
});

console.log("\n=== AGENT OUTPUT ===");
console.log(JSON.stringify(result, null, 2));
console.log("====================\n");
