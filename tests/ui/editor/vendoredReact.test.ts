// @vitest-environment node
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

/**
 * The App Router runs on the React that Next vendors (next/dist/compiled/react, a 19.2 canary in Next 15.5),
 * not the installed one Vitest uses; a hook only the installed React has passes every unit test and breaks
 * the page (useEffectEvent, wave 5). Every runtime name the ui code imports from "react" must exist there.
 */
const ROOTS = ["lib/editor", "lib/ui", "components/screens", "components/ui", "app/dev/kit", "app/dev/island"];
const SOURCE = /\.(ts|tsx)$/;
const REACT_IMPORT = /import\s+(?!type\b)\{([^}]*)\}\s+from\s+"react";/g;

function sourcesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return sourcesUnder(full);
    return SOURCE.test(name) ? [full] : [];
  });
}

function runtimeReactNames(source: string): string[] {
  return [...source.matchAll(REACT_IMPORT)].flatMap((match) =>
    (match[1] ?? "")
      .split(",")
      .map((part) => part.trim())
      .filter((part) => part.length > 0 && !part.startsWith("type "))
      .map((part) => part.split(/\s+as\s+/)[0] ?? part),
  );
}

describe("the ui code imports from React only what the App Router's React exports", () => {
  it("finds every named runtime import in next/dist/compiled/react", () => {
    const vendored: Record<string, unknown> = createRequire(import.meta.url)("next/dist/compiled/react");
    const missing = ROOTS.flatMap((root) => sourcesUnder(path.join(process.cwd(), root))).flatMap((file) =>
      runtimeReactNames(readFileSync(file, "utf8"))
        .filter((name) => !(name in vendored))
        .map((name) => `${path.relative(process.cwd(), file)}: ${name}`),
    );
    expect(missing).toEqual([]);
  });
});
