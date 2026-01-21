import { treaty } from "@elysiajs/eden";
import type { App } from "../../../backend";

export const eden = treaty<App>(import.meta.env.VITE_BACKEND_URL!, {
  fetch: {
    credentials: "include",
    mode: "cors",
  },
});
