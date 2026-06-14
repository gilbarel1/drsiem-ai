import path from "path";
import mdx from "fumadocs-mdx/vite";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type PluginOption } from "vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";

// https://vite.dev/config/
export default defineConfig({
  server: {
    port: 3003,
  },
  preview: {
    port: 3003,
  },
  plugins: [
    mdx() as unknown as PluginOption,
    tanstackRouter({
      target: "react",
      autoCodeSplitting: true,
    }),
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      collections: path.resolve(__dirname, "./.source"),
    },
  },
});
