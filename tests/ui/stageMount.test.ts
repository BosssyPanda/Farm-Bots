// @vitest-environment node
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * brief-ui-w3b step 5: pages stop mounting scenes. The AppShell's world layer mounts [world]'s
 * one stage (components/screens/worldStage.ts), and nothing else in the new screens imports a
 * scene. The two old worldScene.ts seams are deletion candidates, unused, and skipped here.
 */

const ROOT = path.resolve(__dirname, "..", "..");
const SCREEN_DIRS = ["app/title", "app/map", "app/island", "app/settings", "app/dev/island", "components/screens"];
const DELETION_CANDIDATES = new Set(["components/screens/map/worldScene.ts", "components/screens/island/worldScene.ts"]);
const SCENE_IMPORT = /from\s+["'][^"']*(worldScene|LazyWorldMapScene|LazyIslandScene|WorldMapScene|IslandScene|WorldCanvas)["']/;
const STAGE_IMPORT = /from\s+["']@\/components\/world\/stage\/LazyWorldStage["']/;
const STAGE_SEAM_IMPORT = /from\s+["'](\.\/|@\/components\/screens\/)worldStage["']/;

function sourceFiles(dir: string): readonly string[] {
  return readdirSync(path.join(ROOT, dir), { recursive: true, encoding: "utf8" })
    .filter((file) => /\.tsx?$/.test(file))
    .map((file) => path.join(dir, file));
}

const files = SCREEN_DIRS.flatMap(sourceFiles).filter((file) => !DELETION_CANDIDATES.has(file));
const read = (file: string): string => readFileSync(path.join(ROOT, file), "utf8");

describe("one world stage, mounted by the AppShell", () => {
  it("finds the screens it scans", () => {
    expect(files).toEqual(expect.arrayContaining(["app/map/page.tsx", "app/island/[id]/page.tsx", "components/screens/ShellLayers.tsx"]));
  });

  it("lets no page or screen import a scene of its own", () => {
    expect(files.filter((file) => SCENE_IMPORT.test(read(file)))).toEqual([]);
  });

  it("imports [world]'s stage in exactly one seam, and only the world layers mount it (the root's, and a shell's own where the root has none)", () => {
    expect(files.filter((file) => STAGE_IMPORT.test(read(file)))).toEqual(["components/screens/worldStage.ts"]);
    expect(files.filter((file) => STAGE_SEAM_IMPORT.test(read(file)))).toEqual(["components/screens/ShellLayers.tsx", "components/screens/WorldHost.tsx"]);
  });
});

describe("the ?arrangement= override", () => {
  it("is read on the dev island page only: no founder-facing route passes an arrangement", () => {
    const routes = ["app/title", "app/map", "app/island", "app/settings"].flatMap(sourceFiles);
    expect(routes.filter((file) => /arrangement/.test(read(file)))).toEqual([]);
    expect(read("app/dev/island/[id]/page.tsx")).toMatch(/arrangementParam\(/);
  });
});

/** The style files a module reaches through static imports (a dynamic import() is its own chunk and does not count). */
function styleFilesFrom(entry: string): readonly string[] {
  const seen = new Set<string>();
  const visit = (file: string): void => {
    if (seen.has(file)) return;
    seen.add(file);
    if (/\.(css|json)$/.test(file)) return;
    const source = read(file).replace(/\/\*[\s\S]*?\*\//g, "");
    for (const [, from] of source.matchAll(/^\s*(?:import|export)\s+(?!type\b)(?:[^"';]*?from\s+)?["']([^"']+)["']/gm)) {
      const base = from.startsWith("@/") ? from.slice(2) : from.startsWith(".") ? path.join(path.dirname(file), from) : null;
      const found = base === null ? undefined : ["", ".ts", ".tsx", ".mjs", "/index.ts", "/index.tsx"].map((end) => base + end).find((name) => existsSync(path.join(ROOT, name)) && statSync(path.join(ROOT, name)).isFile());
      if (found !== undefined) visit(found);
    }
  };
  visit(entry);
  return [...seen].filter((file) => file.endsWith(".css"));
}

describe("the root layout's styles", () => {
  it("are globals.css alone: a CSS module reached from the root loads before the .ds base in a finished build, and the base's text colour wins over the pages' own", () => {
    expect(styleFilesFrom("components/screens/AppShell.tsx")).toContain("components/screens/shell.module.css");
    expect(styleFilesFrom("app/layout.tsx")).toEqual(["app/globals.css"]);
  });
});
