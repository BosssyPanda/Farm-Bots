// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";
import { compileSystem, scanSources, walkCss } from "./lib/tailwind";

/**
 * The new screens (wave 2) get their utilities generated, and the layout swaps
 * that must work before hydration are real media queries: the narrow notice
 * at 1024 px (AppShell) and the Concepts drawer at 1440 px (island view).
 */

let css = "";
let files: readonly string[] = [];

beforeAll(async () => {
  const compiler = await compileSystem();
  const scan = scanSources(compiler);
  files = scan.files;
  css = compiler.build([...scan.candidates]);
});

function mediaOf(selector: string): readonly string[] {
  return walkCss(css)
    .filter((rule) => rule.prelude === selector)
    .map((rule) => rule.context.join(" "));
}

describe("screen stylesheet", () => {
  it("scans every new screen, the title route included", () => {
    for (const file of [
      "app/title/page.tsx",
      "app/map/page.tsx",
      "app/settings/page.tsx",
      "app/island/[id]/page.tsx",
      "components/screens/AppShell.tsx",
    ]) {
      expect(files).toContain(file);
    }
  });

  it("hides game content below 1024 px, the notice from 1024 px, and a closed drawer below 1440 px", () => {
    expect(mediaOf(String.raw`.max-laptop\:hidden`)).toEqual(["@media (width < 1024px)"]);
    expect(mediaOf(String.raw`.laptop\:hidden`)).toEqual(["@media (width >= 1024px)"]);
    expect(mediaOf(String.raw`.max-wide\:hidden`)).toEqual(["@media (width < 1440px)"]);
    expect(mediaOf(String.raw`.wide\:hidden`)).toEqual(["@media (width >= 1440px)"]);
  });
});
