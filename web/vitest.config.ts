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
    // coverage. The real numbers are printed in CI (63.73% statements,
    // 72.03% branches with the field-vitals suite included); `components/icons.tsx`
    // is the largest uncovered file because it is pure SVG path data.
    coverage: {
      provider: "v8",
      reporter: ["text-summary", "json-summary"],
      thresholds: {
        statements: 60,
        branches: 68,
        functions: 44,
        lines: 60,
      },
    },
  },
});
