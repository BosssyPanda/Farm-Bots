// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import tokens from "@/lib/design/tokens.json";
import { ROOT, walkCss } from "./lib/tailwind";

/**
 * brief-ui-w3b steps 2-3: the AppShell's layers and slots in components/screens/shell.module.css.
 * jsdom cannot apply a CSS module, so the rules are read here and checked against the tokens.
 */

const css = readFileSync(path.join(ROOT, "components", "screens", "shell.module.css"), "utf8");
const theme = readFileSync(path.join(ROOT, "lib", "design", "theme.generated.css"), "utf8");
const rules = walkCss(css);
const LAPTOP = `@media (width >= ${tokens.layout.breakpointsPx.noticeBelow}px)`;

function declarations(selector: string, context: string | null = LAPTOP): Readonly<Record<string, string>> {
  const rule = rules.find((candidate) => candidate.prelude === selector && (candidate.context[0] ?? null) === context);
  if (!rule) throw new Error(`shell.module.css has no "${selector}" rule ${context ? `in ${context}` : "at the top level"}`);
  const pairs = rule.body
    .split(";")
    .map((declaration) => declaration.trim())
    .filter(Boolean)
    .map((declaration) => {
      const colon = declaration.indexOf(":");
      return [declaration.slice(0, colon).trim(), declaration.slice(colon + 1).trim()] as const;
    });
  return Object.fromEntries(pairs);
}

describe("shell.module.css layers", () => {
  it("stacks world, panels and chrome by the tokens' z-indexes, not by DOM order", () => {
    expect(declarations(".world")).toMatchObject({ display: "block", position: "fixed", inset: "0", "z-index": "var(--fb-z-world)" });
    expect(declarations(".panels")).toMatchObject({ position: "fixed", top: "var(--fb-chrome-height)", bottom: "0", "z-index": "var(--fb-z-panels)" });
    expect(declarations(".chrome")).toMatchObject({ position: "fixed", top: "0", height: "var(--fb-chrome-height)", "z-index": "var(--fb-z-chrome)" });
    expect(declarations(".flow")).toMatchObject({ position: "relative", "z-index": "var(--fb-z-panels)", "padding-top": "var(--fb-chrome-height)" });
  });

  it("lets the pointer through the panels layer to the world, and back on every panel and control", () => {
    expect(declarations(".panels")["pointer-events"]).toBe("none");
    expect(declarations(".panel, .interactive", null)["pointer-events"]).toBe("auto");
  });

  it("hides the world layer and the game below 1024 px, the media query being the tokens' notice width", () => {
    expect(declarations(".world", null).display).toBe("none");
    expect(declarations(".game", null).display).toBe("none");
    const queries = new Set(rules.flatMap((rule) => rule.context));
    expect([...queries]).toEqual([LAPTOP]);
  });

  it("starts main at the window's top when there is no chrome", () => {
    expect(declarations(".panels.noChrome").top).toBe("0");
    expect(declarations(".flow.noChrome")["padding-top"]).toBe("0");
  });
});

describe("shell.module.css panel slots", () => {
  it("docks the slots flush to the window edges below the chrome, at full height", () => {
    expect(declarations('[data-arrangement="docked"] .slot')).toEqual({ top: "0", bottom: "0" });
    expect(declarations(".left")).toEqual({ left: "0", width: "var(--fb-slot-left)" });
    expect(declarations(".right")).toEqual({ right: "0", width: "var(--fb-slot-right)" });
  });

  it("floats them inset by the panel inset, the panel gap apart, with the existing radius and shadow tokens", () => {
    expect(declarations('[data-arrangement="floating"] .slot')).toEqual({
      top: "var(--fb-panel-inset)",
      bottom: "var(--fb-panel-inset)",
      gap: "var(--fb-panel-gap)",
    });
    expect(declarations('[data-arrangement="floating"] .left')).toEqual({ left: "var(--fb-panel-inset)" });
    expect(declarations('[data-arrangement="floating"] .right')).toEqual({ right: "var(--fb-panel-inset)" });
    expect(declarations('[data-arrangement="floating"] .panel')).toEqual({ "border-radius": "var(--radius-lg)", "box-shadow": "var(--shadow-panel)" });
  });

  it("frames the world view like the insets: beside docked slots below the chrome, or the whole window when floating", () => {
    expect(declarations(".worldView")).toEqual({
      position: "absolute",
      top: "0",
      right: "var(--fb-slot-right)",
      bottom: "0",
      left: "var(--fb-slot-left)",
    });
    expect(declarations('[data-arrangement="floating"] .worldView')).toEqual({ position: "fixed", inset: "0" });
    expect(declarations(".game", null)).toMatchObject({ "--fb-slot-left": "0px", "--fb-slot-right": "0px" });
  });
});

describe("shell.module.css values", () => {
  const body = rules.map((rule) => rule.body).join(";");

  it("takes every length and z-index from a token custom property, apart from zeros and the full window height", () => {
    const literals = body.match(/-?\d*\.?\d+(px|rem|em|vh|vw|%)/g) ?? [];
    expect(literals.filter((literal) => !["0px", "100dvh"].includes(literal) && !literal.startsWith("100dvh"))).toEqual([]);
    const zIndexes = [...body.matchAll(/z-index:\s*([^;]+)/g)].map((match) => match[1].trim());
    expect(zIndexes.every((value) => /^var\(--fb-z-(world|panels|chrome|overlay)\)$/.test(value))).toBe(true);
  });

  it("uses only custom properties that the generated theme declares, besides the slot widths it sets itself", () => {
    const used = new Set([...body.matchAll(/var\((--[a-z0-9-]+)\)/g)].map((match) => match[1]));
    for (const name of used) {
      if (name.startsWith("--fb-slot-")) continue;
      expect(theme, name).toContain(`${name}:`);
    }
  });

  it("animates nothing", () => {
    expect(css.replace(/\/\*[\s\S]*?\*\//g, "")).not.toMatch(/transition|animation|@keyframes/);
  });
});
