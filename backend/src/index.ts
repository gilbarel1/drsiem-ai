import { Elysia } from "elysia";
import { betterAuthMiddleware } from "./lib/auth";
import ai from "./modules/ai";

export default new Elysia()
  .use(betterAuthMiddleware)
  .get("/", () => "Hello")
  .use(ai);



