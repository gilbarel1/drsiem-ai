module.exports = [
"[project]/instrumentation.ts [instrumentation] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "register",
    ()=>register
]);
(()=>{
    const e = new Error("Cannot find module '@vercel/otel'");
    e.code = 'MODULE_NOT_FOUND';
    throw e;
})();
;
function register() {
    registerOTel({
        serviceName: "ai-chatbot"
    });
}
}),
];

//# sourceMappingURL=instrumentation_ts_cf8be71b._.js.map