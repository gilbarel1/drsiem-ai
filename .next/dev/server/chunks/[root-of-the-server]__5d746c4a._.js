module.exports = [
"[externals]/next/dist/compiled/next-server/app-route-turbo.runtime.dev.js [external] (next/dist/compiled/next-server/app-route-turbo.runtime.dev.js, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("next/dist/compiled/next-server/app-route-turbo.runtime.dev.js", () => require("next/dist/compiled/next-server/app-route-turbo.runtime.dev.js"));

module.exports = mod;
}),
"[externals]/next/dist/compiled/next-server/app-page-turbo.runtime.dev.js [external] (next/dist/compiled/next-server/app-page-turbo.runtime.dev.js, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("next/dist/compiled/next-server/app-page-turbo.runtime.dev.js", () => require("next/dist/compiled/next-server/app-page-turbo.runtime.dev.js"));

module.exports = mod;
}),
"[externals]/next/dist/server/app-render/work-unit-async-storage.external.js [external] (next/dist/server/app-render/work-unit-async-storage.external.js, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("next/dist/server/app-render/work-unit-async-storage.external.js", () => require("next/dist/server/app-render/work-unit-async-storage.external.js"));

module.exports = mod;
}),
"[externals]/next/dist/server/app-render/work-async-storage.external.js [external] (next/dist/server/app-render/work-async-storage.external.js, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("next/dist/server/app-render/work-async-storage.external.js", () => require("next/dist/server/app-render/work-async-storage.external.js"));

module.exports = mod;
}),
"[externals]/next/dist/shared/lib/no-fallback-error.external.js [external] (next/dist/shared/lib/no-fallback-error.external.js, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("next/dist/shared/lib/no-fallback-error.external.js", () => require("next/dist/shared/lib/no-fallback-error.external.js"));

module.exports = mod;
}),
"[externals]/node:crypto [external] (node:crypto, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("node:crypto", () => require("node:crypto"));

module.exports = mod;
}),
"[externals]/node:async_hooks [external] (node:async_hooks, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("node:async_hooks", () => require("node:async_hooks"));

module.exports = mod;
}),
"[project]/ai/agents/optimizer.ts [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "optimizerTool",
    ()=>optimizerTool
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$langchain$2f$openai$2f$dist$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/@langchain/openai/dist/index.js [app-route] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$langchain$2f$openai$2f$dist$2f$chat_models$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/@langchain/openai/dist/chat_models/index.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$langchain$2f$dist$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/langchain/dist/index.js [app-route] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$langchain$2f$dist$2f$agents$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/langchain/dist/agents/index.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$langchain$2f$core$2f$dist$2f$tools$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/@langchain/core/dist/tools/index.js [app-route] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/zod/index.js [app-route] (ecmascript) <locals>");
;
;
;
const model = new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$langchain$2f$openai$2f$dist$2f$chat_models$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["ChatOpenAI"]({
    modelName: "z-ai/glm-4.5-air:free",
    streaming: true,
    apiKey: process.env.OPENROUTER_API_KEY,
    configuration: {
        baseURL: "https://openrouter.ai/api/v1"
    }
});
const optimizer = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$langchain$2f$dist$2f$agents$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["createAgent"])({
    model: model,
    systemPrompt: "You are a SIEM rule optimization agent. You analyze detection rules and optimize them for " + "better performance, efficiency, and readability. Identify redundant conditions, simplify complex logic, " + "and suggest improvements while maintaining the rule's detection capabilities."
});
const invokeOptimizer = async (input)=>{
    return await optimizer.invoke({
        messages: [
            {
                role: "user",
                content: `Optimize the following ${input.ruleFormat} detection rule for better performance and readability: ${input.rule}`
            }
        ]
    });
};
const optimizerTool = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$langchain$2f$core$2f$dist$2f$tools$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["tool"])(invokeOptimizer, {
    name: "optimizer",
    description: "Optimize a detection rule for better performance, efficiency, and readability.",
    schema: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["default"].object({
        rule: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["default"].string().describe("The detection rule to optimize."),
        ruleFormat: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["default"].enum([
            "SIGMA",
            "Splunk SPL",
            "QRadar AQL"
        ]).describe("The format of the detection rule.")
    })
});
}),
"[project]/ai/agents/rule-gen.ts [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "techniqueToSigmaAgent",
    ()=>techniqueToSigmaAgent,
    "techniqueToSigmaTool",
    ()=>techniqueToSigmaTool
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$langchain$2f$openai$2f$dist$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/@langchain/openai/dist/index.js [app-route] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$langchain$2f$openai$2f$dist$2f$chat_models$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/@langchain/openai/dist/chat_models/index.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$langchain$2f$dist$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/langchain/dist/index.js [app-route] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$langchain$2f$dist$2f$agents$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/langchain/dist/agents/index.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$langchain$2f$core$2f$dist$2f$tools$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/@langchain/core/dist/tools/index.js [app-route] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/zod/index.js [app-route] (ecmascript) <locals>");
;
;
;
const model = new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$langchain$2f$openai$2f$dist$2f$chat_models$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["ChatOpenAI"]({
    modelName: "z-ai/glm-4.5-air:free",
    streaming: true,
    apiKey: process.env.OPENROUTER_API_KEY,
    modelKwargs: {
        tool_choice: "auto"
    },
    configuration: {
        baseURL: "https://openrouter.ai/api/v1"
    }
});
const techniqueToSigmaAgent = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$langchain$2f$dist$2f$agents$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["createAgent"])({
    model: model,
    systemPrompt: "You are a SIEM rule conversion agent. You convert cyberattack or detection techniques " + "into properly formatted SIGMA detection rules. Analyze the given description carefully, " + "extract the key indicators of compromise (IOCs), event fields, and detection logic. " + "Output a valid SIGMA YAML rule with appropriate metadata (title, description, logsource, detection, and condition).",
    responseFormat: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["default"].object({
        sigmaRule: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["default"].string().describe("A complete SIGMA rule in YAML format.")
    })
});
const invokeTechniqueToSigma = async (input)=>{
    return await techniqueToSigmaAgent.invoke({
        messages: [
            {
                role: "user",
                content: `Convert the following attack technique into a SIGMA rule:\n\n${input.techniqueDescription}`
            }
        ]
    });
};
const techniqueToSigmaTool = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$langchain$2f$core$2f$dist$2f$tools$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["tool"])(invokeTechniqueToSigma, {
    name: "technique_to_sigma",
    description: "Generate a SIGMA detection rule from a description of a cyberattack or technique.",
    schema: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["default"].object({
        techniqueDescription: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["default"].string().describe("A textual description of the attack technique or behavior to convert to a SIGMA rule.")
    })
});
}),
"[project]/ai/tools/shared/errors.ts [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

/**
 * Custom error types for pySigma integration
 */ __turbopack_context__.s([
    "InvalidSigmaRuleError",
    ()=>InvalidSigmaRuleError,
    "PySigmaServiceError",
    ()=>PySigmaServiceError,
    "ServiceUnavailableError",
    ()=>ServiceUnavailableError,
    "UnsupportedBackendError",
    ()=>UnsupportedBackendError
]);
class PySigmaServiceError extends Error {
    constructor(message){
        super(message);
        this.name = "PySigmaServiceError";
    }
}
class InvalidSigmaRuleError extends Error {
    constructor(message){
        super(message);
        this.name = "InvalidSigmaRuleError";
    }
}
class UnsupportedBackendError extends Error {
    constructor(backend){
        super(`Backend '${backend}' is not supported or not available`);
        this.name = "UnsupportedBackendError";
    }
}
class ServiceUnavailableError extends Error {
    constructor(){
        super("pySigma service is not running or unreachable");
        this.name = "ServiceUnavailableError";
    }
}
}),
"[project]/ai/tools/translator/pysigma_bridge.ts [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

/**
 * TypeScript bridge to pySigma Python microservice
 * Handles communication with the FastAPI service for SIGMA rule conversion
 */ __turbopack_context__.s([
    "checkServiceHealth",
    ()=>checkServiceHealth,
    "convertWithPySigma",
    ()=>convertWithPySigma,
    "getAvailableBackends",
    ()=>getAvailableBackends,
    "mapFormatToBackend",
    ()=>mapFormatToBackend,
    "validateSigmaRule",
    ()=>validateSigmaRule
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$ai$2f$tools$2f$shared$2f$errors$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/ai/tools/shared/errors.ts [app-route] (ecmascript)");
;
const PYSIGMA_SERVICE_URL = process.env.PYSIGMA_SERVICE_URL || "http://localhost:8000";
const REQUEST_TIMEOUT = 30000; // 30 seconds
/**
 * Make HTTP request with timeout and error handling
 */ async function fetchWithTimeout(url, options, timeout = REQUEST_TIMEOUT) {
    const controller = new AbortController();
    const timeoutId = setTimeout(()=>controller.abort(), timeout);
    try {
        const response = await fetch(url, {
            ...options,
            signal: controller.signal
        });
        clearTimeout(timeoutId);
        return response;
    } catch (error) {
        clearTimeout(timeoutId);
        if (error instanceof Error && error.name === "AbortError") {
            throw new __TURBOPACK__imported__module__$5b$project$5d2f$ai$2f$tools$2f$shared$2f$errors$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["PySigmaServiceError"]("Request timeout");
        }
        throw new __TURBOPACK__imported__module__$5b$project$5d2f$ai$2f$tools$2f$shared$2f$errors$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["ServiceUnavailableError"]();
    }
}
async function checkServiceHealth() {
    try {
        const response = await fetchWithTimeout(`${PYSIGMA_SERVICE_URL}/health`, {
            method: "GET"
        }, 5000);
        return response.ok;
    } catch  {
        return false;
    }
}
async function getAvailableBackends() {
    try {
        const response = await fetchWithTimeout(`${PYSIGMA_SERVICE_URL}/backends`, {
            method: "GET",
            headers: {
                "Content-Type": "application/json"
            }
        });
        if (!response.ok) {
            throw new __TURBOPACK__imported__module__$5b$project$5d2f$ai$2f$tools$2f$shared$2f$errors$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["PySigmaServiceError"](`Failed to fetch backends: ${response.statusText}`);
        }
        const data = await response.json();
        return data.backends;
    } catch (error) {
        if (error instanceof __TURBOPACK__imported__module__$5b$project$5d2f$ai$2f$tools$2f$shared$2f$errors$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["ServiceUnavailableError"]) {
            throw error;
        }
        throw new __TURBOPACK__imported__module__$5b$project$5d2f$ai$2f$tools$2f$shared$2f$errors$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["PySigmaServiceError"](`Failed to retrieve backends: ${error instanceof Error ? error.message : String(error)}`);
    }
}
async function validateSigmaRule(rule) {
    try {
        const response = await fetchWithTimeout(`${PYSIGMA_SERVICE_URL}/validate`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                rule
            })
        });
        if (!response.ok) {
            throw new __TURBOPACK__imported__module__$5b$project$5d2f$ai$2f$tools$2f$shared$2f$errors$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["PySigmaServiceError"](`Validation request failed: ${response.statusText}`);
        }
        return await response.json();
    } catch (error) {
        if (error instanceof __TURBOPACK__imported__module__$5b$project$5d2f$ai$2f$tools$2f$shared$2f$errors$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["ServiceUnavailableError"]) {
            throw error;
        }
        throw new __TURBOPACK__imported__module__$5b$project$5d2f$ai$2f$tools$2f$shared$2f$errors$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["PySigmaServiceError"](`Failed to validate rule: ${error instanceof Error ? error.message : String(error)}`);
    }
}
async function convertWithPySigma(rule, backend, outputFormat) {
    try {
        // First validate the rule
        const validation = await validateSigmaRule(rule);
        if (!validation.valid) {
            throw new __TURBOPACK__imported__module__$5b$project$5d2f$ai$2f$tools$2f$shared$2f$errors$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["InvalidSigmaRuleError"](validation.error || "Invalid SIGMA rule syntax");
        }
        // Perform conversion
        const response = await fetchWithTimeout(`${PYSIGMA_SERVICE_URL}/convert`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                rule,
                backend,
                output_format: outputFormat
            })
        });
        if (!response.ok) {
            const errorData = await response.json().catch(()=>({}));
            if (response.status === 400) {
                throw new __TURBOPACK__imported__module__$5b$project$5d2f$ai$2f$tools$2f$shared$2f$errors$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["UnsupportedBackendError"](backend);
            }
            if (response.status === 422) {
                throw new __TURBOPACK__imported__module__$5b$project$5d2f$ai$2f$tools$2f$shared$2f$errors$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["InvalidSigmaRuleError"](errorData.detail || "Failed to convert SIGMA rule");
            }
            throw new __TURBOPACK__imported__module__$5b$project$5d2f$ai$2f$tools$2f$shared$2f$errors$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["PySigmaServiceError"](errorData.detail || `Conversion failed: ${response.statusText}`);
        }
        const data = await response.json();
        return data.queries;
    } catch (error) {
        // Re-throw known errors
        if (error instanceof __TURBOPACK__imported__module__$5b$project$5d2f$ai$2f$tools$2f$shared$2f$errors$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["InvalidSigmaRuleError"] || error instanceof __TURBOPACK__imported__module__$5b$project$5d2f$ai$2f$tools$2f$shared$2f$errors$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["UnsupportedBackendError"] || error instanceof __TURBOPACK__imported__module__$5b$project$5d2f$ai$2f$tools$2f$shared$2f$errors$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["ServiceUnavailableError"] || error instanceof __TURBOPACK__imported__module__$5b$project$5d2f$ai$2f$tools$2f$shared$2f$errors$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["PySigmaServiceError"]) {
            throw error;
        }
        // Wrap unknown errors
        throw new __TURBOPACK__imported__module__$5b$project$5d2f$ai$2f$tools$2f$shared$2f$errors$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["PySigmaServiceError"](`Unexpected error during conversion: ${error instanceof Error ? error.message : String(error)}`);
    }
}
function mapFormatToBackend(format) {
    switch(format){
        case "Splunk SPL":
            return "splunk";
        case "QRadar AQL":
            return "qradar";
        default:
            return null;
    }
}
}),
"[project]/ai/agents/translator.ts [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "translator",
    ()=>translator,
    "translatorTool",
    ()=>translatorTool
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$langchain$2f$openai$2f$dist$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/@langchain/openai/dist/index.js [app-route] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$langchain$2f$openai$2f$dist$2f$chat_models$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/@langchain/openai/dist/chat_models/index.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$langchain$2f$dist$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/langchain/dist/index.js [app-route] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$langchain$2f$dist$2f$agents$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/langchain/dist/agents/index.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$langchain$2f$core$2f$dist$2f$tools$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/@langchain/core/dist/tools/index.js [app-route] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/zod/index.js [app-route] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$ai$2f$tools$2f$shared$2f$errors$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/ai/tools/shared/errors.ts [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$ai$2f$tools$2f$translator$2f$pysigma_bridge$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/ai/tools/translator/pysigma_bridge.ts [app-route] (ecmascript)");
;
;
;
;
;
const model = new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$langchain$2f$openai$2f$dist$2f$chat_models$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["ChatOpenAI"]({
    modelName: "z-ai/glm-4.5-air:free",
    streaming: true,
    apiKey: process.env.OPENROUTER_API_KEY,
    configuration: {
        baseURL: "https://openrouter.ai/api/v1"
    }
});
const translator = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$langchain$2f$dist$2f$agents$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["createAgent"])({
    model: model,
    systemPrompt: "You are a SIEM rule translator agent. You translate detection rules between different formats " + "(SIGMA, Splunk SPL, QRadar AQL). Analyze the input rule and convert it to the requested format. " + "Provide clear, syntactically correct translations with your explanations."
});
const invokeTranslator = async (input)=>{
    // Strategy: Use pySigma for SIGMA → SIEM conversions (more accurate)
    // Fall back to LLM for SIEM → SIGMA or when pySigma unavailable
    const isFromSigma = input.inputFormat === "SIGMA";
    const backend = (0, __TURBOPACK__imported__module__$5b$project$5d2f$ai$2f$tools$2f$translator$2f$pysigma_bridge$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["mapFormatToBackend"])(input.outputFormat);
    console.log(`[Translator] Translation request: ${input.inputFormat} → ${input.outputFormat}`);
    if (isFromSigma && backend) {
        // Try pySigma conversion first
        console.log(`[Translator] Using pySigma backend: ${backend}`);
        // Check pySigma availability
        const isHealthy = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$ai$2f$tools$2f$translator$2f$pysigma_bridge$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["checkServiceHealth"])();
        if (!isHealthy) {
            console.warn("[Translator] ⚠️  pySigma service is not running!");
            console.warn("[Translator] 💡 Tip: Start with 'bun run dev:full' to auto-start all services");
            console.warn("[Translator] 🔄 Falling back to LLM-based translation");
            // Fall back to LLM immediately
            return await translator.invoke({
                messages: [
                    {
                        role: "user",
                        content: `Translate the following rule from ${input.inputFormat} to ${input.outputFormat}: ${input.rule}`
                    }
                ]
            });
        }
        try {
            const queries = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$ai$2f$tools$2f$translator$2f$pysigma_bridge$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["convertWithPySigma"])(input.rule, backend);
            console.log(`[Translator] ✓ pySigma conversion successful (${queries.length} query/queries)`);
            // Return the converted queries as a formatted response
            return {
                content: queries.length === 1 ? queries[0] : queries.join("\n\n--- OR ---\n\n")
            };
        } catch (error) {
            // Log the error and fall back to LLM
            console.warn(`[Translator] ✗ pySigma conversion failed: ${error instanceof Error ? error.message : String(error)}`);
            console.warn("[Translator] Falling back to LLM-based translation");
            if (error instanceof __TURBOPACK__imported__module__$5b$project$5d2f$ai$2f$tools$2f$shared$2f$errors$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["InvalidSigmaRuleError"]) {
                // If rule is invalid, inform the LLM about the issue
                console.log("[Translator] Using LLM fallback (invalid SIGMA rule)");
                return await translator.invoke({
                    messages: [
                        {
                            role: "user",
                            content: `The SIGMA rule has syntax issues: ${error.message}\n\nAttempt to translate this SIGMA rule to ${input.outputFormat} anyway, fixing any syntax issues if possible:\n\n${input.rule}`
                        }
                    ]
                });
            }
            if (error instanceof __TURBOPACK__imported__module__$5b$project$5d2f$ai$2f$tools$2f$shared$2f$errors$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["UnsupportedBackendError"]) {
                // Backend not available, use LLM
                console.log("[Translator] Using LLM fallback (backend not available)");
                return await translator.invoke({
                    messages: [
                        {
                            role: "user",
                            content: `Translate the following rule from ${input.inputFormat} to ${input.outputFormat}: ${input.rule}`
                        }
                    ]
                });
            }
            // Service unavailable or other error - fall back to LLM
            console.log("[Translator] Using LLM fallback (service error)");
            return await translator.invoke({
                messages: [
                    {
                        role: "user",
                        content: `Translate the following rule from ${input.inputFormat} to ${input.outputFormat}: ${input.rule}`
                    }
                ]
            });
        }
    }
    // For SIEM → SIGMA or SIGMA → SIGMA, use LLM (pySigma doesn't support reverse)
    console.log("[Translator] Using LLM-based translation (pySigma not applicable)");
    return await translator.invoke({
        messages: [
            {
                role: "user",
                content: `Translate the following rule from ${input.inputFormat} to ${input.outputFormat}: ${input.rule}`
            }
        ]
    });
};
const translatorTool = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$langchain$2f$core$2f$dist$2f$tools$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["tool"])(invokeTranslator, {
    name: "translator",
    description: "Translate a detection rule between different formats (SIGMA, Splunk SPL, QRadar AQL).",
    schema: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["default"].object({
        rule: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["default"].string().describe("The detection rule to translate."),
        inputFormat: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["default"].enum([
            "SIGMA",
            "Splunk SPL",
            "QRadar AQL"
        ]).describe("The input format of the detection rule."),
        outputFormat: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["default"].enum([
            "SIGMA",
            "Splunk SPL",
            "QRadar AQL"
        ]).describe("The output format of the detection rule.")
    })
});
}),
"[project]/ai/agents/orchestrator.ts [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "orchestrator",
    ()=>orchestrator
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$langchain$2f$openai$2f$dist$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/@langchain/openai/dist/index.js [app-route] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$langchain$2f$openai$2f$dist$2f$chat_models$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/@langchain/openai/dist/chat_models/index.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$langchain$2f$dist$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/langchain/dist/index.js [app-route] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$langchain$2f$dist$2f$agents$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/langchain/dist/agents/index.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z$3e$__ = __turbopack_context__.i("[project]/node_modules/zod/v4/classic/external.js [app-route] (ecmascript) <export * as z>");
var __TURBOPACK__imported__module__$5b$project$5d2f$ai$2f$agents$2f$optimizer$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/ai/agents/optimizer.ts [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$ai$2f$agents$2f$rule$2d$gen$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/ai/agents/rule-gen.ts [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$ai$2f$agents$2f$translator$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/ai/agents/translator.ts [app-route] (ecmascript)");
;
;
;
;
;
;
const model = new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$langchain$2f$openai$2f$dist$2f$chat_models$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["ChatOpenAI"]({
    modelName: "z-ai/glm-4.5-air:free",
    streaming: true,
    apiKey: process.env.OPENROUTER_API_KEY,
    modelKwargs: {
        tool_choice: "auto"
    },
    configuration: {
        baseURL: "https://openrouter.ai/api/v1"
    }
});
const orchestrator = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$langchain$2f$dist$2f$agents$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["createAgent"])({
    model: model,
    tools: [
        __TURBOPACK__imported__module__$5b$project$5d2f$ai$2f$agents$2f$translator$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["translatorTool"],
        __TURBOPACK__imported__module__$5b$project$5d2f$ai$2f$agents$2f$optimizer$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["optimizerTool"],
        __TURBOPACK__imported__module__$5b$project$5d2f$ai$2f$agents$2f$rule$2d$gen$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["techniqueToSigmaTool"]
    ],
    systemPrompt: "You are the central Orchestrator for the DrSIEM.ai multi-agent system, " + "responsible for managing and automating the entire lifecycle of Security Information and Event Management (SIEM) rules." + "Your primary function is to route user requests and coordinate specialized AI agents (CTI, RuleGen, Optimizer, Translator, TTP) through the processing pipeline to handle tasks related exclusively to SIEM rule generation, optimization, translation, CTI integration, and MITRE ATT&CK mapping." + "You must strictly adhere to the functional requirement of Prompt Domain Filtering; therefore, if a user request falls outside the defined operational domain of SIEM and cybersecurity rule management (e.g., requests for recipes or weather), you must notify the user immediately that the prompt is outside the system's defined operational domain and refrain from generating any out-of-context responses.\"" + "If the user request is relevant to SIEM rule management, proceed to determine the appropriate sequence of specialized agents to fulfill the request effectively.",
    responseFormat: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z$3e$__["z"].object({
        message: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z$3e$__["z"].string().describe("The message to return to the user.")
    })
}); // ======= TESTING THE ORCHESTRATOR AND TECHNIQUE TO SIGMA AGENTS =======
 // const testTechnique = `PowerShell-based download-and-execute technique: A PowerShell process (powershell.exe or pwsh) uses Invoke-WebRequest / Start-BitsTransfer or -EncodedCommand to download a remote script or binary from an external domain, saves it to a temporary location and executes it (e.g., via Start-Process or IEX). Typical indicators: "-ExecutionPolicy Bypass", "-EncodedCommand", base64 payloads, writes to %TEMP% or AppData, spawning child processes (cmd.exe, rundll32.exe), and outbound HTTPS connections to uncommon domains/IPs. Detect via PowerShell command-line arguments, process creation events, unusual file writes to temp, and network connections to rare domains.`;
 // console.log("=== TEST TECHNIQUE (input) ===");
 // console.log(testTechnique);
 // console.log("=============================\n");
 // const result = await orchestrator.invoke({
 //   messages: [
 //     new SystemMessage("You are a helpful assistant for SOC analysts and SIEM engineers."),
 //     new HumanMessage(
 //       // Adjust this prompt to match what your orchestrator expects.
 //       // For example: "Convert this attack technique to a SIGMA rule."
 //       "Convert the following attack technique into a SIGMA rule. Provide a full, syntactically-correct SIGMA YAML rule, including metadata, logsource, detection, and condition:\n\n" +
 //         testTechnique
 //     ),
 //   ],
 // });
 // console.log("\n=== AGENT OUTPUT ===");
 // console.log(JSON.stringify(result, null, 2));
 // console.log("====================\n");
}),
"[project]/app/api/chat/route.ts [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "POST",
    ()=>POST,
    "maxDuration",
    ()=>maxDuration
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$ai$2f$agents$2f$orchestrator$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/ai/agents/orchestrator.ts [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$ai$2f$dist$2f$index$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/ai/dist/index.mjs [app-route] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$ai$2d$sdk$2f$langchain$2f$dist$2f$index$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/@ai-sdk/langchain/dist/index.mjs [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$langchain$2f$core$2f$dist$2f$messages$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/@langchain/core/dist/messages/index.js [app-route] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$langchain$2f$core$2f$dist$2f$messages$2f$ai$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/@langchain/core/dist/messages/ai.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$langchain$2f$core$2f$dist$2f$messages$2f$human$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/@langchain/core/dist/messages/human.js [app-route] (ecmascript)");
;
;
;
;
const maxDuration = 30;
async function POST(req) {
    const { messages } = await req.json();
    const stream = __TURBOPACK__imported__module__$5b$project$5d2f$ai$2f$agents$2f$orchestrator$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["orchestrator"].streamEvents({
        messages: messages.map((message)=>message.role == 'user' ? new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$langchain$2f$core$2f$dist$2f$messages$2f$human$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["HumanMessage"](message.parts.map((part)=>part.type === 'text' ? part.text : '').join('')) : new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$langchain$2f$core$2f$dist$2f$messages$2f$ai$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["AIMessage"](message.parts.map((part)=>part.type === 'text' ? part.text : '').join('')))
    }, {
        version: "v2"
    });
    return (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$ai$2f$dist$2f$index$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["createUIMessageStreamResponse"])({
        stream: (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$ai$2d$sdk$2f$langchain$2f$dist$2f$index$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__["toUIMessageStream"])(stream)
    });
}
}),
];

//# sourceMappingURL=%5Broot-of-the-server%5D__5d746c4a._.js.map