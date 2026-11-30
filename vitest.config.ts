import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["lib/**/*.test.ts", "media/src/**/*.test.ts", "media/container/**/*.test.ts", "app/**/*.test.ts"],
  },
});
