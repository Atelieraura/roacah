/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Project site: https://atelieraura.github.io/roacah/ (repository name must be "roacah")
export default defineConfig({
  plugins: [react()],
  base: "/roacah/",
  build: { target: "es2022", sourcemap: false },
  test: { environment: "node", include: ["src/**/*.test.ts"] },
});
