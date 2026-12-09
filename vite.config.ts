/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Project site: https://atelieraura.github.io/raocah/ (repository name must be "raocah")
export default defineConfig({
  plugins: [react()],
  base: "/raocah/",
  build: { target: "es2022", sourcemap: false },
  test: { environment: "node", include: ["src/**/*.test.ts"] },
});
