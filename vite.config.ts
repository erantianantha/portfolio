import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const r = (p: string) => path.resolve(import.meta.dirname, p);

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": r("./src") },
  },
  build: {
    rollupOptions: {
      input: { main: r("index.html"), resume: r("resume.html") },
    },
  },
});
