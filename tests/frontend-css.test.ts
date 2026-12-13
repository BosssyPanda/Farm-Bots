import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string): string => readFileSync(join(process.cwd(), file), "utf8");

describe("frontend responsive cockpit CSS", () => {
  it("keeps the farm column before the lesson/editor stack on mobile", () => {
    const css = read("app/legacy.css");

    expect(css).toMatch(/@media\s*\(max-width:\s*900px\)[\s\S]*\.col-right\s*\{[\s\S]*order:\s*1/);
    expect(css).toMatch(/@media\s*\(max-width:\s*900px\)[\s\S]*\.col-left\s*\{[\s\S]*order:\s*2/);
  });

  it("loads v1's CSS first, then the design system, and nothing else", () => {
    const globals = read("app/globals.css").replace(/\/\*[\s\S]*?\*\//g, "");
    const imports = [...globals.matchAll(/^@import\s+"([^"]+)";$/gm)].map((match) => match[1]);

    expect(imports).toEqual(["./legacy.css", "../lib/design/system.css"]);
    expect(globals.replace(/^@import\s+"[^"]+";$/gm, "").trim()).toBe("");
  });
});
