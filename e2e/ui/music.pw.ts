/**
 * The game music (founder request 2026-12-14, answer line 159): no song is fetched before the
 * player's first click or key; then exactly one, and moving to another screen does not restart it.
 * Settings has a labelled Play music switch that a keyboard reaches.
 */
import { expect, test } from "@playwright/test";

test("music: nothing before the first key, then one song that carries across screens", async ({ page }) => {
  const songs: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname.startsWith("/music/")) songs.push(url.pathname);
  });
  await page.goto("/", { waitUntil: "load" });
  await page.waitForTimeout(2_000);
  expect(songs, "no song before the first interaction").toEqual([]);
  await page.keyboard.press("Tab");
  await expect.poll(() => songs.length, { timeout: 5_000 }).toBe(1);
  expect(songs[0]).toMatch(/^\/music\/[A-Za-z_]+\.m4a$/);
  const first = songs[0];
  await page.getByRole("link", { name: "Settings" }).click();
  await page.waitForURL("**/settings");
  const toggle = page.getByRole("switch", { name: "Play music" });
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await page.waitForTimeout(1_000);
  expect(new Set(songs), "the same song keeps playing").toEqual(new Set([first]));
  await toggle.focus();
  await page.keyboard.press("Space");
  await expect(toggle).toHaveAttribute("aria-checked", "false");
});
