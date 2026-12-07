import { fileURLToPath } from "node:url";
import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./vitest.setup.ts"],
    // Session worktrees under .claude/ hold copies of these tests; never run them from here.
    exclude: [...configDefaults.exclude, ".claude/**"],
    // `npm run test:coverage` (user ruling 2026-12-06): V8 coverage of app code and build scripts.
    coverage: {
      provider: "v8",
      include: ["app/**", "components/**", "lib/**", "scripts/**"],
      reporter: ["text-summary", "json-summary", "html"],
      reportsDirectory: "coverage",
    },
  },
});
