import { Elysia } from "elysia";
import { betterAuthMiddleware } from "./lib/auth";
import ai from "./modules/ai";

const app = new Elysia()
  .use(betterAuthMiddleware)
  .get("/", () => "Hello")
  .use(ai)
  .listen(3002);

export type App = typeof app;

export default app;

console.log(
  `🦊 Elysia is running at ${app.server?.hostname}:${app.server?.port}`
);
