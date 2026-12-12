// @vitest-environment node
import { readFileSync, readdirSync } from "node:fs";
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

  it("imports [world]'s stage in exactly one seam, and only the shell's world layer mounts it", () => {
    expect(files.filter((file) => STAGE_IMPORT.test(read(file)))).toEqual(["components/screens/worldStage.ts"]);
    expect(files.filter((file) => STAGE_SEAM_IMPORT.test(read(file)))).toEqual(["components/screens/ShellLayers.tsx"]);
  });
});

describe("the ?arrangement= override", () => {
  it("is read on the dev island page only: no founder-facing route passes an arrangement", () => {
    const routes = ["app/title", "app/map", "app/island", "app/settings"].flatMap(sourceFiles);
    expect(routes.filter((file) => /arrangement/.test(read(file)))).toEqual([]);
    expect(read("app/dev/island/[id]/page.tsx")).toMatch(/arrangementParam\(/);
  });
});
