/**
 * Reads the island registry's inputs from disk: every content/islands/<id>/world.json and the catalog,
 * as buildRegistry (components/world/islands/worldFields.mjs) takes them. Node only; the drift test and
 * scripts/world/registry.mjs share it.
 */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { IslandRegistryError, REGISTRY_INPUTS } from "../../components/world/islands/worldFields.mjs";

const reason = (error) => (error instanceof Error ? error.message : String(error));

function readJson(root, file) {
  let source;
  try {
    source = readFileSync(path.join(root, file), "utf8");
  } catch (error) {
    throw new IslandRegistryError(`${file}: cannot be read (${reason(error)})`);
  }
  try {
    return JSON.parse(source);
  } catch (error) {
    throw new IslandRegistryError(`${file}: is not valid JSON (${reason(error)})`);
  }
}

/** Island folders that hold a world.json; other folders under content/islands are not islands' world fields. */
function worldFolders(root) {
  const dir = path.join(root, REGISTRY_INPUTS.worldDir);
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch (error) {
    throw new IslandRegistryError(`${REGISTRY_INPUTS.worldDir}: cannot be listed (${reason(error)})`);
  }
  const folders = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  const withWorld = folders.filter((folder) => readdirSync(path.join(dir, folder)).includes(REGISTRY_INPUTS.worldFile));
  return withWorld.sort();
}

/** The generator's inputs under `root` (the repo root, or a scratch copy of it in tests). */
export function readRegistryInputs(root) {
  const worldFiles = worldFolders(root).map((folder) => {
    const file = `${REGISTRY_INPUTS.worldDir}/${folder}/${REGISTRY_INPUTS.worldFile}`;
    return { file, folder, value: readJson(root, file) };
  });
  return { worldFiles, catalogFile: { file: REGISTRY_INPUTS.catalog, value: readJson(root, REGISTRY_INPUTS.catalog) } };
}
