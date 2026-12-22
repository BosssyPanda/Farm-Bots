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
 * - Projects at the proof gate's desktop widths, 1024, 1440 and 1920 px (founder
 *   ruling 2026-12-12; no 320 or 768 px). Width-agnostic gate specs run in all
 *   three; specs that set their own widths run once, in w1440.
 */
const PORT = Number(process.env.PLAYWRIGHT_PORT ?? 3002);

/** Specs that take their main width from the project. */
const EVERY_WIDTH = ["**/qa/smoke.pw.ts", "**/ui/kit.pw.ts", "**/ui/resultsBoard.pw.ts", "**/ui/layoutBossy.pw.ts", "**/ui/layoutMethod.pw.ts", "**/ui/lessonSteps.pw.ts"];

if (process.env.FB_CHROME_OK !== "1") throw new Error("FOUNDER RULE, 22 Dec 2026: never start Google Chrome, not even hidden, so no Playwright run. Prove the work with vitest, tsc and lint, and take pictures with coordinator/webshot/webshot (its .swift header says how). Leave this line uncommitted.");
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
  projects: [
    { name: "w1024", testMatch: EVERY_WIDTH, use: { viewport: { width: 1024, height: 768 } } },
    { name: "w1440", use: { viewport: { width: 1440, height: 900 } } },
    { name: "w1920", testMatch: EVERY_WIDTH, use: { viewport: { width: 1920, height: 1080 } } },
  ],
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
