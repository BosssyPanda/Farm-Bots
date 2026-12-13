/**
 * Test helpers that compile lib/design/system.css the way @tailwindcss/postcss
 * does in the Next build: the same compiler, the same @source scanning (oxide
 * Scanner over compiler.sources, nothing else when root is "none").
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { Scanner } from "@tailwindcss/oxide";
import { __unstable__loadDesignSystem, compile } from "tailwindcss";

export const ROOT = path.resolve(__dirname, "..", "..", "..");
export const SYSTEM_CSS = path.join(ROOT, "lib", "design", "system.css");
const requireFromRoot = createRequire(path.join(ROOT, "package.json"));

interface Stylesheet {
  readonly path: string;
  readonly base: string;
  readonly content: string;
}

async function loadStylesheet(id: string, base: string): Promise<Stylesheet> {
  const file = id.startsWith(".") ? path.resolve(base, id) : requireFromRoot.resolve(id);
  return { path: file, base: path.dirname(file), content: readFileSync(file, "utf8") };
}

const options = { base: path.dirname(SYSTEM_CSS), loadStylesheet };

export type SystemCompiler = Awaited<ReturnType<typeof compile>>;
export type DesignSystem = Awaited<ReturnType<typeof __unstable__loadDesignSystem>>;

export function compileSystem(): Promise<SystemCompiler> {
  return compile(readFileSync(SYSTEM_CSS, "utf8"), options);
}

export function loadSystem(): Promise<DesignSystem> {
  return __unstable__loadDesignSystem(readFileSync(SYSTEM_CSS, "utf8"), options);
}

export interface ScanResult {
  readonly candidates: readonly string[];
  /** Scanned files, relative to the repo root. */
  readonly files: readonly string[];
}

/** Mirrors @tailwindcss/postcss: root "none" adds no automatic source. */
export function scanSources(compiler: SystemCompiler): ScanResult {
  if (compiler.root !== "none") throw new Error("system.css must turn automatic source detection off");
  const scanner = new Scanner({ sources: compiler.sources });
  const candidates = scanner.scan();
  return { candidates, files: scanner.files.map((file) => path.relative(ROOT, file)) };
}

export interface CssRule {
  /** The rule's selector or at-rule prelude, whitespace-collapsed. */
  readonly prelude: string;
  /** Enclosing at-rule preludes, outermost first. */
  readonly context: readonly string[];
  readonly body: string;
}

/**
 * Splits compiled CSS into its innermost blocks. Enough for Tailwind's output and
 * v1's stylesheet: neither has braces inside strings or comments that matter here.
 */
export function walkCss(css: string): readonly CssRule[] {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const rules: CssRule[] = [];
  const stack: { prelude: string; start: number; hasChild: boolean }[] = [];
  let segmentStart = 0;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (char === "{") {
      const prelude = text.slice(segmentStart, i).split(";").pop()?.replace(/\s+/g, " ").trim() ?? "";
      if (stack.length > 0) stack[stack.length - 1].hasChild = true;
      stack.push({ prelude, start: i + 1, hasChild: false });
      segmentStart = i + 1;
    } else if (char === "}") {
      const block = stack.pop();
      if (!block) throw new Error(`Unbalanced "}" at offset ${i}`);
      if (!block.hasChild) {
        rules.push({ prelude: block.prelude, context: stack.map((open) => open.prelude), body: text.slice(block.start, i) });
      }
      segmentStart = i + 1;
    } else if (char === ";" && stack.length === 0) {
      segmentStart = i + 1;
    }
  }
  if (stack.length > 0) throw new Error("Unbalanced \"{\" in stylesheet");
  return rules;
}

/** Custom properties declared in rule bodies or registered with @property. */
export function declaredProperties(css: string): ReadonlySet<string> {
  const names = new Set<string>();
  for (const match of css.matchAll(/(?:^|[;{\s])(--[\w-]+)\s*:/g)) names.add(match[1]);
  for (const match of css.matchAll(/@property\s+(--[\w-]+)/g)) names.add(match[1]);
  return names;
}

/** var() references that have no fallback. */
export function referencesWithoutFallback(css: string): ReadonlySet<string> {
  return new Set([...css.matchAll(/var\(\s*(--[\w-]+)\s*\)/g)].map((match) => match[1]));
}
