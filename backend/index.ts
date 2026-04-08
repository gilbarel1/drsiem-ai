import { Elysia } from "elysia";
import { betterAuthMiddleware } from "./src/lib/auth";
import ai from "./src/modules/ai";


const app = new Elysia()
  .use(betterAuthMiddleware)
  .get("/", () => "Hello")
  .get("/health", () => "OK")
  .use(ai)
  .listen(process.env.PORT ?? 3002);

export type App = typeof app;

export default app.fetch;

console.log(
  `🦊 Elysia is running at ${app.server?.hostname}:${app.server?.port}`
);
