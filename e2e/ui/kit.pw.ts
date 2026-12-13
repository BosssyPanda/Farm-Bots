import { expect, test, type Page } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { KIT_STATES, type KitState } from "../../app/dev/kit/states";
import { runAxe, WCAG22_AA_TAGS } from "../qa/lib/axe";
import { auditScreen } from "./helpers/screenAudit";

/**
 * /dev/kit, the Foreman's kit screen, in a real browser at the project's width (1024, 1440 or 1920 px):
 * for each state a screenshot, an axe scan (WCAG 2.2 A/AA, 0 serious and 0 critical), no console errors,
 * and the screen audit (no overlaps, no clipped text, contrast). Run after `next build`, through heavy.sh:
 *   heavy.sh 1800 npx playwright test e2e/ui/kit.pw.ts
 */
const SHOTS_DIR = path.join(process.cwd(), "proof", "M2", "play", "ui", "work", "kit");
const SETTLE_MS = 700;
/** The results card staggers its rows, then counts up and shows the XP chip (about 2.4 s). */
const RESULTS_SETTLE_MS = 2800;

async function open(page: Page, state: KitState): Promise<string[]> {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console: ${message.text()}`);
  });
  const response = await page.goto(`/dev/kit?state=${state}`, { waitUntil: "load" });
  expect(response?.status()).toBe(200);
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.waitForTimeout(state === "passed" ? RESULTS_SETTLE_MS : SETTLE_MS);
  if (state === "night") await page.keyboard.press("Tab");
  return errors;
}

test.beforeAll(() => {
  mkdirSync(SHOTS_DIR, { recursive: true });
});

for (const state of KIT_STATES) {
  test(`kit screen, state ${state}`, async ({ page }) => {
    const width = page.viewportSize()?.width ?? 0;
    const errors = await open(page, state);
    await page.screenshot({ path: path.join(SHOTS_DIR, `${width}-${state}.png`), animations: "disabled" });

    const axe = await runAxe(page, { tags: WCAG22_AA_TAGS });
    writeFileSync(path.join(SHOTS_DIR, `${width}-${state}-axe.json`), `${JSON.stringify(axe, null, 2)}\n`);
    const violations = axe.rules.join("; ") || "none";
    expect.soft(axe.critical, `critical axe: ${violations}`).toBe(0);
    expect.soft(axe.serious, `serious axe: ${violations}`).toBe(0);

    const audit = await auditScreen(page);
    writeFileSync(path.join(SHOTS_DIR, `${width}-${state}-audit.json`), `${JSON.stringify(audit, null, 2)}\n`);
    expect.soft(audit.overlaps, "HUD parts overlap").toEqual([]);
    expect.soft(audit.offscreen, "HUD parts off screen").toEqual([]);
    expect.soft(audit.clipped, "clipped text").toEqual([]);
    expect.soft(audit.contrastFails, "text under 4.5:1 (3:1 large)").toEqual([]);
    expect.soft(audit.textChecked, "text checked").toBeGreaterThan(5);
    expect.soft(errors, "console or page errors").toEqual([]);
  });
}

test("keyboard focus shows the two-tone ring on a control", async ({ page }) => {
  await open(page, "ready");
  await page.keyboard.press("Tab");
  const focused = page.locator(":focus-visible");
  await expect(focused).toHaveCount(1);
  const style = await focused.evaluate((el) => {
    const cs = getComputedStyle(el);
    return { outline: cs.outlineStyle, width: cs.outlineWidth, shadow: cs.boxShadow };
  });
  expect(style.outline).toBe("solid");
  expect(style.width).toBe("3px");
  expect(style.shadow).toContain("255, 246, 227");
});

test("the loading veil shows its status and makes the screen inert", async ({ page }) => {
  await open(page, "veil");
  await expect(page.getByRole("status").filter({ hasText: "Loading the island" })).toBeVisible();
  const inert = await page.locator("[data-kit-root]").evaluate((el) => el.hasAttribute("inert"));
  expect(inert).toBe(true);
});

test("a compile failure marks its line and shows the printout strip, which rolls up", async ({ page }) => {
  await open(page, "fail-compile");
  await expect(page.locator("li[data-marked]")).toHaveCount(1);
  await expect(page.getByRole("status").filter({ hasText: "Line 4 is missing a ; at the end" })).toBeVisible();
  const body = page.getByRole("region", { name: "Printout" });
  await expect(body).toBeVisible();
  await page.getByRole("button", { name: "Roll up" }).click();
  await expect(body).toBeHidden();
  await expect(page.getByRole("button", { name: "Unroll" })).toHaveAttribute("aria-expanded", "false");
});
