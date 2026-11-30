import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // The app's `@/` imports (tsconfig paths), so route handlers can be tested as they are written.
  resolve: { alias: [{ find: /^@\//, replacement: fileURLToPath(new URL("./", import.meta.url)) }] },
  // JSX as the app's bundler compiles it (the automatic runtime), so render tests need no global React.
  esbuild: { jsx: "automatic" },
  test: {
    environment: "node",
    include: ["lib/**/*.test.ts", "app/**/*.test.ts", "media/src/**/*.test.ts", "media/container/**/*.test.ts"],
  },
});
