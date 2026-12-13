/**
 * world:registry: generates components/world/islands/registry.generated.json from every
 * content/islands/<id>/world.json joined by id with the catalog's islands (CLAUDE.md rule 5).
 * Exits 1, writing nothing, when an input breaks the schema or the id sets differ.
 *
 *   node scripts/world/registry.mjs [--root <repo root>]
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { REGISTRY_INPUTS, buildRegistry, renderRegistry } from "../../components/world/islands/worldFields.mjs";
import { readRegistryInputs } from "./registryFiles.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const ROOT_FLAG = "--root";

function rootFrom(args) {
  if (args.length === 0) return REPO_ROOT;
  if (args.length === 2 && args[0] === ROOT_FLAG) return path.resolve(args[1]);
  throw new Error(`usage: node scripts/world/registry.mjs [${ROOT_FLAG} <repo root>], got: ${args.join(" ")}`);
}

function main() {
  const root = rootFrom(process.argv.slice(2));
  const registry = buildRegistry(readRegistryInputs(root));
  writeFileSync(path.join(root, REGISTRY_INPUTS.output), renderRegistry(registry));
  process.stdout.write(`world:registry wrote ${REGISTRY_INPUTS.output} (${registry.islands.length} islands from ${registry.catalog})\n`);
}

try {
  main();
} catch (error) {
  process.stderr.write(`world:registry: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
