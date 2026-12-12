import { fileURLToPath } from "node:url";
import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  oxc: { jsx: { runtime: "automatic" } },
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
    projects: [
      {
        extends: true,
        test: {
          name: "app",
          // Spelled out rather than relying on how `extends` merges arrays with the root exclude.
          exclude: [...configDefaults.exclude, ".claude/**", "tests/engine/**", "tests/sandbox/**"],
        },
      },
      {
        // Engine files build jars, run the Java suite and time 6.5 s deadlines. They run one file at a
        // time so the suite never starves its own timing tests (alongside the light app project).
        extends: true,
        test: {
          name: "engine",
          include: ["tests/engine/**/*.test.mjs"],
          exclude: [...configDefaults.exclude, ".claude/**"],
          fileParallelism: false,
        },
      },
      {
        // The live sandbox smoke (M1 step 7): real Vercel Sandbox runs, so it is skipped unless
        // FARM_BOTS_SANDBOX_SMOKE=1 and never part of `vitest run --project app`.
        extends: true,
        test: {
          name: "sandbox",
          environment: "node",
          include: ["tests/sandbox/**/*.live.test.ts"],
          exclude: [...configDefaults.exclude, ".claude/**"],
          fileParallelism: false,
          testTimeout: 600_000,
        },
      },
    ],
  },
});
