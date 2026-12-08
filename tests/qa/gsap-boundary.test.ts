// @vitest-environment node
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * GSAP and @gsap/* are imported only in components/cinematics/** (AGENTS.md 6.4).
 * Founder ruling 2026-12-07: this test enforces it instead of an ESLint rule, so
 * eslint.config.mjs stays untouched. v1's components/Celebration.tsx is exempt
 * until cutover deletes it.
 */

const ROOT = path.resolve(__dirname, "..", "..");
const ALLOWED_DIR = "components/cinematics/";
const EXEMPT = new Set(["components/Celebration.tsx"]);
const SKIP = new Set([
  "node_modules",
  ".next",
  ".git",
  ".vercel",
  ".claude",
  "build",
  "coverage",
  "out",
  "proof",
  "public/monaco",
  "e2e/test-results",
  "e2e/report",
]);
const SOURCE_EXT = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".mts", ".cts"]);
const GSAP_IMPORT = new RegExp(
  String.raw`(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)["'](?:gsap(?:/[^"']*)?|@gsap/[^"']+)["']`,
);

function importsGsap(source: string): boolean {
  return GSAP_IMPORT.test(source);
}

function sourceFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const rel = path.relative(ROOT, full).split(path.sep).join("/");
    if (SKIP.has(rel)) continue;
    if (entry.isDirectory()) files.push(...sourceFiles(full));
    else if (entry.isFile() && SOURCE_EXT.has(path.extname(entry.name))) files.push(rel);
  }
  return files;
}

/** Wraps a module name in quotes, so this file never contains a literal GSAP import itself. */
const q = (name: string): string => `"${name}"`;

describe("GSAP import guard", () => {
  it("recognises every import form", () => {
    const samples = [
      `import gsap from ${q("gsap")};`,
      `import { ScrollTrigger } from ${q("gsap/ScrollTrigger")};`,
      `import { useGSAP } from ${q("@gsap/react")};`,
      `import ${q("gsap")};`,
      `export { gsap } from ${q("gsap")};`,
      `const g = await import(${q("gsap")});`,
      `const g = require(${q("gsap")});`,
    ];
    for (const sample of samples) expect(importsGsap(sample), sample).toBe(true);
  });

  it("ignores look-alikes and prose", () => {
    const samples = [
      `import x from ${q("gsapx")};`,
      `import x from ${q("@gsapx/react")};`,
      "// GSAP only in components/cinematics",
      `const name = ${q("gsap")};`,
    ];
    for (const sample of samples) expect(importsGsap(sample), sample).toBe(false);
  });

  it("finds GSAP imports only in components/cinematics and the exempt v1 file", () => {
    const offenders = sourceFiles(ROOT).filter(
      (file) =>
        !file.startsWith(ALLOWED_DIR) && !EXEMPT.has(file) && importsGsap(readFileSync(path.join(ROOT, file), "utf8")),
    );
    expect(offenders).toEqual([]);
  });
});
