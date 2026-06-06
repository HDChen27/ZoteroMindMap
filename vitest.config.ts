import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    testTimeout: 10000,
    include: ["tests/**/*.test.ts"],
    passWithNoTests: true,
    setupFiles: ["tests/setup.ts"],
  },
});
