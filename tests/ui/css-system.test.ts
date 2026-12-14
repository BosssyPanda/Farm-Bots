// @vitest-environment node
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { beforeAll, describe, expect, it } from "vitest";
import {
  ROOT,
  compileSystem,
  declaredProperties,
  loadSystem,
  referencesWithoutFallback,
  scanSources,
  walkCss,
  type CssRule,
  type DesignSystem,
} from "./lib/tailwind";

/**
 * M2.4 step 1: the design system must not change v1's look (AGENTS.md 6.4) and
 * must never reference a CSS variable that does not exist.
 */

/** v1's stylesheet: app/legacy.css after the phase-2 move, app/globals.css before it. */
const LEGACY_CSS = existsSync(path.join(ROOT, "app", "legacy.css"))
  ? path.join(ROOT, "app", "legacy.css")
  : path.join(ROOT, "app", "globals.css");
const V1_MARKUP = [
  "app/classic/page.tsx",
  "app/layout.tsx",
  ...readdirSync(path.join(ROOT, "components"))
    .filter((name) => name.endsWith(".tsx"))
    .map((name) => `components/${name}`),
];
/** next/font sets these at runtime (lib/ui/fonts.ts); every use carries a fallback. */
const RUNTIME_FONT_VARIABLES = new Set(["--font-fraunces", "--font-instrument-sans", "--font-mono"]);
/** CSS budget for the whole global stylesheet, gzipped (AGENTS.md 6.4). */
const CSS_BUDGET_GZIP_BYTES = 35 * 1024;
const legacyCss = readFileSync(LEGACY_CSS, "utf8");

let css = "";
let scannedFiles: readonly string[] = [];
let system: DesignSystem;

beforeAll(async () => {
  const compiler = await compileSystem();
  const scan = scanSources(compiler);
  scannedFiles = scan.files;
  css = compiler.build([...scan.candidates]);
  system = await loadSystem();
});

function v1RootVariables(): ReadonlySet<string> {
  const root = walkCss(legacyCss).filter((rule) => rule.prelude === ":root");
  return new Set(root.flatMap((rule) => [...declaredProperties(rule.body)]));
}

function v1ClassNames(): readonly string[] {
  const fromCss = walkCss(legacyCss)
    .filter((rule) => !rule.context.some((open) => open.startsWith("@keyframes")))
    .flatMap((rule) => [...rule.prelude.matchAll(/\.(-?[a-zA-Z_][\w-]*)/g)].map((match) => match[1]));
  const fromMarkup = V1_MARKUP.flatMap((file) => classTokensIn(readFileSync(path.join(ROOT, file), "utf8")));
  return [...new Set([...fromCss, ...fromMarkup])].sort();
}

/** String and template-literal text inside every className={...} or className="..." in a file. */
function classTokensIn(source: string): readonly string[] {
  const tokens: string[] = [];
  for (const match of source.matchAll(/className=/g)) {
    const expression = attributeExpression(source, (match.index ?? 0) + match[0].length);
    for (const literal of expression.matchAll(/"([^"]*)"|'([^']*)'|`([^`]*)`/g)) {
      const text = (literal[1] ?? literal[2] ?? literal[3] ?? "").replace(/\$\{[^}]*\}/g, " ");
      tokens.push(...text.split(/\s+/).filter((token) => /^-?[a-zA-Z][\w:/.[\]-]*$/.test(token)));
    }
  }
  return tokens;
}

function attributeExpression(source: string, start: number): string {
  if (source[start] !== "{") return source.slice(start, source.indexOf(source[start], start + 1) + 1);
  let depth = 0;
  for (let i = start; i < source.length; i += 1) {
    if (source[i] === "{") depth += 1;
    if (source[i] === "}") depth -= 1;
    if (depth === 0) return source.slice(start, i + 1);
  }
  throw new Error("Unclosed className expression");
}

/** Splits a selector list on top-level commas only (not inside :where(...) or [...]). */
function splitSelectorList(selector: string): readonly string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < selector.length; i += 1) {
    if (selector[i] === "(" || selector[i] === "[") depth += 1;
    if (selector[i] === ")" || selector[i] === "]") depth -= 1;
    if (selector[i] === "," && depth === 0) {
      parts.push(selector.slice(start, i).trim());
      start = i + 1;
    }
  }
  return [...parts, selector.slice(start).trim()];
}

function isScoped(rule: CssRule): boolean {
  if (rule.prelude.startsWith("@property")) return true;
  if (rule.context.includes("@layer properties")) return true;
  if (rule.context.some((open) => open.startsWith("@keyframes"))) return true;
  // Tailwind nests @supports fallbacks inside the rule they belong to.
  const selector = [...rule.context, rule.prelude].filter((prelude) => !prelude.startsWith("@")).pop();
  if (!selector) return false;
  return splitSelectorList(selector).every(
    (part) => part === ":root" || part === ":host" || part.startsWith(".") || part.startsWith(":where(.ds)"),
  );
}

describe("design-system stylesheet (lib/design/system.css)", () => {
  it("turns Tailwind's automatic source detection off and never scans v1 files", async () => {
    const compiler = await compileSystem();
    expect(compiler.root).toBe("none");
    for (const file of scannedFiles) {
      expect(V1_MARKUP).not.toContain(file);
      expect(file).not.toMatch(/^(lib\/[^/]+\.tsx?|app\/(globals|legacy)\.css)$/);
    }
  });

  it("emits the .ds base and the focus-ring utility", () => {
    expect(css).toMatch(/\n\.ds \{/);
    expect(css).toContain("outline: 2px solid var(--color-focus);");
  });

  it("never references a CSS variable that is not defined", () => {
    const declared = declaredProperties(css);
    const missing = [...referencesWithoutFallback(css)].filter(
      (name) => !declared.has(name) && !RUNTIME_FONT_VARIABLES.has(name),
    );
    expect(missing).toEqual([]);
  });

  it("styles nothing outside .ds roots or class selectors, so v1's page is unchanged", () => {
    const global = walkCss(css).filter((rule) => !isScoped(rule)).map((rule) => rule.prelude);
    expect(global).toEqual([]);
  });

  it("defines no CSS variable that v1 defines", () => {
    const v1 = v1RootVariables();
    expect(v1.size).toBeGreaterThan(10);
    const clashes = [...declaredProperties(css)].filter((name) => v1.has(name));
    expect(clashes).toEqual([]);
  });

  it("has no utility named like a v1 class", () => {
    const names = v1ClassNames();
    expect(names.length).toBeGreaterThan(50);
    const generated = system.candidatesToCss([...names]);
    const clashes = names.filter((_name, index) => generated[index] !== null);
    expect(clashes).toEqual([]);
  });

  it("keeps v1 plus the design system within the 35 KB gzip CSS budget", () => {
    const bytes = gzipSync(`${legacyCss}\n${css}`).length;
    expect(bytes).toBeLessThanOrEqual(CSS_BUDGET_GZIP_BYTES);
  });
});
