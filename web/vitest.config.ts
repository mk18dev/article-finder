import { fileURLToPath, URL } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Unit tests run in jsdom with the same `@/` alias as the app, so a component
// test imports exactly what the browser build imports.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./", import.meta.url)),
    },
  },
  test: {
    environment: "jsdom",
    include: ["tests/**/*.test.{ts,tsx}"],
    setupFiles: ["./tests/setup.ts"],
    restoreMocks: true,
    // A floor, not a target: it fails the moment a change lowers the measured
    // coverage. The real numbers are printed in CI (55.85% statements,
    // 64.63% branches when the gate was added; `components/icons.tsx` is the
    // largest uncovered file because it is pure SVG path data).
    coverage: {
      provider: "v8",
      reporter: ["text-summary", "json-summary"],
      thresholds: {
        statements: 55,
        branches: 64,
        functions: 41,
        lines: 54,
      },
    },
  },
});
