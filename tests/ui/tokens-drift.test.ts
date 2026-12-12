// @vitest-environment node
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { deriveTheme } from "@/lib/design/theme.mjs";
import tokens from "@/lib/design/tokens.json";

/**
 * M2.4 step 1: the Tailwind @theme is generated from tokens.json (AGENTS.md rulings
 * plus the lane's provisional picks) by scripts/ui/tokens.mjs, and this drift test
 * regenerates it and compares.
 */

const ROOT = path.resolve(__dirname, "..", "..");
const SCRIPT = path.join(ROOT, "scripts", "ui", "tokens.mjs");
const GENERATED = path.join(ROOT, "lib", "design", "theme.generated.css");
const scratch = mkdtempSync(path.join(tmpdir(), "fb-ui-tokens-"));

afterAll(() => rmSync(scratch, { recursive: true, force: true }));

function runTokens(args: readonly string[]): SpawnSyncReturns<string> {
  return spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8" });
}

function writeTokens(name: string, edit: (copy: Record<string, unknown>) => void): string {
  const copy = JSON.parse(JSON.stringify(tokens)) as Record<string, unknown>;
  edit(copy);
  const file = path.join(scratch, name);
  writeFileSync(file, JSON.stringify(copy));
  return file;
}

describe("generated theme (npm run ui:tokens)", () => {
  it("matches tokens.json: the committed file is what the generator writes now", () => {
    const result = runTokens(["--check"]);
    expect(result.stderr).toBe("");
    expect(result.status).toBe(0);
  });

  it("fails the check when a ruled value changes without regenerating", () => {
    const changed = writeTokens("changed.json", (copy) => {
      (copy.ui as Record<string, string>).accent = "#E0653D";
    });
    const result = runTokens(["--check", "--tokens", changed]);
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/theme\.generated\.css is stale \(line \d+: expected "  --color-accent: #E0653D;"/);
  });

  it("refuses malformed tokens instead of writing a partial theme", () => {
    const broken = writeTokens("broken.json", (copy) => {
      (copy.ui as Record<string, string>).ink = "ivory";
    });
    const out = path.join(scratch, "never-written.css");
    const result = runTokens(["--tokens", broken, "--out", out]);
    expect(result.status).toBe(2);
    expect(result.stderr).toContain('ui.ink: "ivory" is not #RRGGBB');
    expect(() => readFileSync(out)).toThrow(/ENOENT/);
  });

  it("refuses an unknown arrangement and layers whose z-indexes do not rise", () => {
    const shellOf = (copy: Record<string, unknown>): Record<string, unknown> =>
      (copy.layout as Record<string, Record<string, unknown>>).shell;
    const stacked = writeTokens("stacked.json", (copy) => {
      shellOf(copy).arrangement = "stacked";
    });
    const unordered = writeTokens("unordered.json", (copy) => {
      shellOf(copy).zIndex = { world: 0, panels: 20, chrome: 20, overlay: 30 };
    });
    const out = path.join(scratch, "never-written-shell.css");
    const first = runTokens(["--tokens", stacked, "--out", out]);
    expect(first.status).toBe(2);
    expect(first.stderr).toContain('layout.shell.arrangement: "stacked" is not one of docked, floating');
    const second = runTokens(["--tokens", unordered, "--out", out]);
    expect(second.status).toBe(2);
    expect(second.stderr).toContain("layout.shell.zIndex must rise world < panels < chrome < overlay, got 0, 20, 20, 30");
    expect(() => readFileSync(out)).toThrow(/ENOENT/);
  });
});

describe("theme content", () => {
  const css = readFileSync(GENERATED, "utf8");
  const theme = deriveTheme(tokens);

  it("removes Tailwind's stock palette and the other namespaces the design system owns", () => {
    for (const namespace of ["color", "font", "text", "radius", "shadow", "breakpoint"]) {
      expect(css).toContain(`  --${namespace}-*: initial;`);
    }
  });

  it("copies every ui and diorama colour verbatim", () => {
    for (const [name, hex] of Object.entries(tokens.ui)) expect(css).toContain(`  --color-${name}: ${hex};`);
    expect(css).toContain(`  --color-diorama-sky-top: ${tokens.diorama.skyTop};`);
    expect(css).toContain(`  --color-diorama-sky-horizon: ${tokens.diorama.skyHorizon};`);
    expect(theme.colors).toHaveLength(Object.keys(tokens.ui).length + Object.keys(tokens.diorama).length);
  });

  it("adds the three derived badge tints as their own colours, never replacing a ruled one", () => {
    expect(theme.tints).toHaveLength(3);
    for (const tint of theme.tints) {
      expect(css).toContain(`  --color-${tint.name}: ${tint.hex}; /* 16% ${tint.source} over surface-2`);
      expect(Object.keys(tokens.ui)).not.toContain(tint.name);
    }
  });

  it("uses the 4-pt spacing step, the five radii and the type scale sizes", () => {
    expect(css).toContain("  --spacing: 0.25rem; /* 4 px */");
    expect(theme.radii.map((radius) => radius.px)).toEqual(tokens.layout.radiiPx);
    expect(theme.typeScale.map((step) => [step.name, step.sizePx])).toEqual([
      ["display-xl", 40],
      ["display-lg", 32],
      ["display-md", 24],
      ["display-sm", 20],
      ["ui-lg", 16],
      ["ui-md", 14],
      ["ui-sm", 13],
      ["ui-xs", 12],
      ["code-md", 14],
      ["code-sm", 13],
    ]);
  });

  it("snaps every line height to the 4 px grid", () => {
    for (const step of theme.typeScale) expect(step.lineHeightPx % tokens.layout.spacingStepPx).toBe(0);
  });

  it("reads the three elevation shadows from tokens.json unchanged, with no derived shade left", () => {
    expect(theme.shadows.elevation.map((shadow) => [shadow.name, shadow.value])).toEqual([
      ["raised", tokens.shadow.raised],
      ["panel", tokens.shadow.panel],
      ["overlay", tokens.shadow.overlay],
    ]);
    for (const shadow of theme.shadows.elevation) expect(css).toContain(`  --shadow-${shadow.name}: ${shadow.value};`);
    expect(css).not.toContain("rgb(13 8 5");
  });

  it("derives the press effects, the hover glow in the ruled glow colour, and darker lips", () => {
    expect(theme.shadows.effects.map((shadow) => shadow.name)).toEqual(["bevel", "sunk", "glow"]);
    expect(css).toContain(`  --shadow-sunk: inset ${tokens.shadow.raised};`);
    expect(css).toContain("  --shadow-glow: 0 0 0 1px rgb(255 210 122 / 0.5)");
    expect(tokens.feel.hoverGlow).toBe("#FFD27A");
    expect(theme.lips.map((lip) => [lip.name, lip.hex])).toEqual([
      ["accent-lip", "#9B472B"],
      ["err-lip", "#9E3436"],
    ]);
  });

  it("maps the breakpoints to the notice and full-cockpit widths", () => {
    expect(css).toContain(`  --breakpoint-laptop: ${tokens.layout.breakpointsPx.noticeBelow}px;`);
    expect(css).toContain(`  --breakpoint-wide: ${tokens.layout.breakpointsPx.fullCockpitFrom}px;`);
  });

  it("draws the focus ring from tokens.json focus: the ring, the gap inside it and the dark halo", () => {
    expect(tokens.focus.ringPx).toBe(tokens.layout.focusRingPx);
    expect(theme.focusRing).toEqual({ width: 2, offset: 2, haloPx: 6, haloColor: tokens.focus.haloColor, insetOffset: -4 });
    expect(css).toMatch(/@utility focus-ring \{\n {2}outline: 2px solid var\(--color-focus\);/);
    expect(css).toContain(`  outline-offset: 2px;\n  box-shadow: 0 0 0 6px ${tokens.focus.haloColor};`);
  });

  it("uses the page background as the focus halo colour", () => {
    expect(tokens.focus.haloColor).toBe(tokens.ui.bg);
  });

  it("mirrors the focus ring inside the box for edge-flush scroll panels: halo at the edge, then the ring, then the gap", () => {
    const { ringPx, haloPx, offsetPx } = tokens.focus;
    expect(theme.focusRing.insetOffset).toBe(-(haloPx + ringPx));
    expect(css).toContain(
      "@utility focus-ring-inset {\n" +
        `  outline: ${ringPx}px solid var(--color-focus);\n` +
        `  outline-offset: -${haloPx + ringPx}px;\n` +
        `  box-shadow: inset 0 0 0 ${haloPx + ringPx + offsetPx}px ${tokens.focus.haloColor};\n}`,
    );
  });

  it("emits the app shell from layout.shell: lengths in rem, one z-index per layer, rising world to overlay", () => {
    const { shell } = tokens.layout;
    expect(theme.shell.arrangement).toBe(shell.arrangement);
    expect(css).toContain(`  --fb-chrome-height: ${shell.chromeHeightPx / 16}rem; /* ${shell.chromeHeightPx} px */`);
    expect(css).toContain(`  --fb-panel-inset: ${shell.panelInsetPx / 16}rem; /* ${shell.panelInsetPx} px */`);
    expect(css).toContain(`  --fb-panel-gap: ${shell.panelGapPx / 16}rem; /* ${shell.panelGapPx} px */`);
    const layers = ["world", "panels", "chrome", "overlay"] as const;
    for (const layer of layers) expect(css).toContain(`  --fb-z-${layer}: ${shell.zIndex[layer]};`);
    const order = layers.map((layer) => shell.zIndex[layer]);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(new Set(order).size).toBe(layers.length);
  });
});

describe("token provenance", () => {
  it("marks the lane's own shadow, focus and app-shell picks provisional in the data", () => {
    expect(tokens.shadow.status).toMatch(/^provisional: /);
    expect(tokens.focus.status).toMatch(/^provisional: /);
    expect(tokens.layout.shell.status).toBe("provisional: the founder rules on mockups");
    expect(tokens.layout.shell).toMatchObject({ arrangement: "docked", chromeHeightPx: 56, panelInsetPx: 16, panelGapPx: 12 });
    expect(tokens.layout.shell.zIndex).toEqual({ world: 0, panels: 10, chrome: 20, overlay: 30 });
  });

  it("names its AGENTS.md sources and lists the lane's picks, claiming nothing verbatim", () => {
    for (const section of ["§2", "§6.1", "§6.4"]) expect(tokens.source).toContain(section);
    for (const pick of ["JetBrains Mono weight 400", "shadow", "focus", "layout.shell"]) expect(tokens.source).toContain(pick);
    expect(tokens.source).not.toMatch(/verbatim/i);
  });

  it("has no touch-target token: laptops and desktops only", () => {
    expect(JSON.stringify(tokens)).not.toMatch(/touch/i);
    expect(tokens.layout.minTargetPx).toBe(32);
  });
});
