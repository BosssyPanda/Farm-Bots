// @vitest-environment node
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import {
  REGISTRY_INPUTS,
  buildRegistry,
  renderRegistry,
  type RegistryInputs,
} from "@/components/world/islands/worldFields.mjs";
import { readRegistryInputs } from "@/scripts/world/registryFiles.mjs";

// The CLI tests start a program of their own; on a busy computer that takes longer than the usual 5 s.
vi.setConfig({ testTimeout: 60_000 });

/**
 * Brief step 2: the registry is generated (CLAUDE.md rule 5). The drift check runs the generator's pure
 * core in memory on the real inputs and compares with the committed file; the CLI checks run
 * scripts/world/registry.mjs on scratch copies of the inputs.
 */

const ROOT = path.resolve(__dirname, "..", "..");
const SCRIPT = path.join(ROOT, "scripts", "world", "registry.mjs");
const scratch = mkdtempSync(path.join(tmpdir(), "fb-world-registry-"));

afterAll(() => rmSync(scratch, { recursive: true, force: true }));

const committed = (): string => readFileSync(path.join(ROOT, REGISTRY_INPUTS.output), "utf8");

function withoutWorld(inputs: RegistryInputs, folder: string): RegistryInputs {
  return { ...inputs, worldFiles: inputs.worldFiles.filter((world) => world.folder !== folder) };
}

/** A scratch copy of the generator's inputs, optionally without one island's world.json. */
function scratchRoot(name: string, dropFolder: string | null): string {
  const root = path.join(scratch, name);
  cpSync(path.join(ROOT, REGISTRY_INPUTS.worldDir), path.join(root, REGISTRY_INPUTS.worldDir), { recursive: true });
  if (dropFolder !== null) rmSync(path.join(root, REGISTRY_INPUTS.worldDir, dropFolder), { recursive: true });
  mkdirSync(path.dirname(path.join(root, REGISTRY_INPUTS.catalog)), { recursive: true });
  cpSync(path.join(ROOT, REGISTRY_INPUTS.catalog), path.join(root, REGISTRY_INPUTS.catalog));
  mkdirSync(path.dirname(path.join(root, REGISTRY_INPUTS.output)), { recursive: true });
  return root;
}

const runGenerator = (root: string): SpawnSyncReturns<string> =>
  spawnSync(process.execPath, [SCRIPT, "--root", root], { encoding: "utf8" });

describe("generated island registry", () => {
  it("is exactly what the generator's core builds from today's inputs (drift check)", () => {
    expect(renderRegistry(buildRegistry(readRegistryInputs(ROOT)))).toBe(committed());
  });

  it("refuses id sets that differ, naming the difference both ways", () => {
    const inputs = readRegistryInputs(ROOT);
    const observatory = inputs.worldFiles.find((world) => world.folder === "observatory");
    if (observatory === undefined) throw new Error("the observatory world.json is missing from the inputs");
    const atlantis = {
      file: "content/islands/atlantis/world.json",
      folder: "atlantis",
      value: { ...(observatory.value as Record<string, unknown>), id: "atlantis" },
    };
    const changed = { ...withoutWorld(inputs, "observatory"), worldFiles: [...withoutWorld(inputs, "observatory").worldFiles, atlantis] };
    expect(() => buildRegistry(changed)).toThrow(
      "island ids differ: world.json without a catalog island: atlantis; catalog islands without a world.json: observatory",
    );
  });

  it("emits each island's availability from its look: coming soon for a placeholder, playable once approved", () => {
    const inputs = readRegistryInputs(ROOT);
    const approved = inputs.worldFiles.map((world) =>
      world.folder === "home-farm" ? { ...world, value: { ...(world.value as Record<string, unknown>), look: "approved" } } : world,
    );
    const registry = buildRegistry({ ...inputs, worldFiles: approved });
    const availability = Object.fromEntries(registry.islands.map((island) => [island.id, island.availability]));
    expect(availability["home-farm"]).toBe("playable");
    expect(Object.values(availability).filter((value) => value === "coming-soon")).toHaveLength(8);
    expect(committed()).toContain('"availability": "coming-soon"');
    expect(committed()).not.toContain('"availability": "playable"');
  });

  it("refuses a world.json whose id is not its folder name", () => {
    const inputs = readRegistryInputs(ROOT);
    const moved = inputs.worldFiles.map((world) => (world.folder === "market-town" ? { ...world, folder: "market" } : world));
    expect(() => buildRegistry({ ...inputs, worldFiles: moved })).toThrow(
      'content/islands/market-town/world.json: id must match its folder "market", got "market-town"',
    );
  });

  it("refuses two catalog islands with the same unlock order", () => {
    const inputs = readRegistryInputs(ROOT);
    const catalog = inputs.catalogFile.value as { islands: Array<Record<string, unknown>> };
    const islands = catalog.islands.map((island) => (island.id === "observatory" ? { ...island, order: 8 } : island));
    const clash = { ...inputs, catalogFile: { ...inputs.catalogFile, value: { ...catalog, islands } } };
    expect(() => buildRegistry(clash)).toThrow("unlock order 8 is used twice: hedge-maze, observatory");
  });

  it("CLI: exits 1 naming the missing world.json and writes nothing", () => {
    const root = scratchRoot("missing-world", "observatory");
    const result = runGenerator(root);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("catalog islands without a world.json: observatory");
    expect(existsSync(path.join(root, REGISTRY_INPUTS.output))).toBe(false);
  });

  it("CLI: writes the committed registry, byte for byte, from a copy of the inputs", () => {
    const root = scratchRoot("complete", null);
    writeFileSync(path.join(root, REGISTRY_INPUTS.output), "stale\n");
    const result = runGenerator(root);
    expect(result.stderr).toBe("");
    expect(result.status).toBe(0);
    expect(result.stdout).toBe(`world:registry wrote ${REGISTRY_INPUTS.output} (9 islands from ${REGISTRY_INPUTS.catalog})\n`);
    expect(readFileSync(path.join(root, REGISTRY_INPUTS.output), "utf8")).toBe(committed());
  });
});
