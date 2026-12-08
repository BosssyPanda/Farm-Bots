import { defineConfig } from "@playwright/test";

/**
 * Play-lane browser checks (docs/lanes.md, machine rules).
 * - One headless Chrome, one worker, nothing written outside e2e/.
 * - Chromium comes from the installed Google Chrome (channel "chrome"),
 *   so Playwright never downloads a browser.
 * - The server is `next start` on a prior `next build` (79 MB) rather than
 *   `next dev` (1.4 GB); run the build first, under the heavy-job lock.
 * - Its own port, 3002 (3000 and 3001 are dev servers), and never a server
 *   that is already running, so screenshots and timings come from the build.
 */
const PORT = Number(process.env.PLAYWRIGHT_PORT ?? 3002);

export default defineConfig({
  testDir: "e2e",
  testMatch: "**/*.pw.ts",
  outputDir: "e2e/test-results",
  reporter: [["list"], ["html", { outputFolder: "e2e/report", open: "never" }]],
  workers: 1,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  timeout: 180_000,
  use: {
    channel: "chrome",
    headless: true,
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
