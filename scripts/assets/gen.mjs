#!/usr/bin/env node
/**
 * assets:gen: compile every asset contract into lib/assets/contracts.generated.ts.
 *
 *   npm run assets:gen             write the file
 *   node scripts/assets/gen.mjs --check   exit 1 if the committed file is stale
 *
 * Sources: art/blender/<asset>/contract.json and art/islands/<id>/contract.json
 * (AGENTS.md 6.7). The output keeps what play's code needs: every name, each tracked
 * entry's status ("built" or "planned"), clip loops, the bone (Bossy) or parent node (island
 * kits, map) of sockets and proxies, and the runtime hooks without their prose. Long text
 * (triggers, uses, notes) stays in the JSON.
 *
 * Names. GLTFLoader (three 0.187.0) passes every node name, bones included, through
 * PropertyBinding.sanitizeNodeName, which drops . : / [ ] and turns whitespace into _:
 * "GEO_Bossy_Rotor.FL" loads as object.name "GEO_Bossy_RotorFL". Node, bone, socket and
 * proxy names are emitted as loaded, and two that would load as one stop the build.
 * Morph, material and clip names load as authored.
 *
 * Keys. Every list is keyed by meaning (the name without its type and asset prefixes and
 * the characters above), so play reads names and never writes them: bones.upper_armL,
 * sockets.HandL. A runtime list of names is keyed too: names that differ only in a side
 * suffix by that side, and a group's "nodes" list on the group itself, so
 * runtime.rotors.FL, runtime.rotors.blurDiscs.FL and runtime.eyes.L.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { PropertyBinding } from "three";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const OUT = join(ROOT, "lib", "assets", "contracts.generated.ts");
const SOURCE_DIRS = [join(ROOT, "art", "blender"), join(ROOT, "art", "islands")];
const IDENTIFIER = /^[a-z][a-z0-9_]*$/;
const TYPE_PREFIX = /^(?:(?:GEO|RIG|SOCK|COL|FX|M)_|DEF-)/;
const LOD_PREFIX = /^(?:LOD1_)?/; // kept in the key, so an LOD1 node never shares one with its GEO_ twin
const SIDED = /^(.*)\.([A-Za-z]{1,2})$/;
const KEY = /^[A-Za-z][A-Za-z0-9_]*$/;

/** A node or bone name as GLTFLoader gives it (object.name). */
const loadedName = (name) => PropertyBinding.sanitizeNodeName(name);
const asAuthored = (name) => name;

/** Every contract.json one level below the source directories, sorted by asset name. */
export function contractFiles() {
  const files = [];
  for (const dir of SOURCE_DIRS) {
    if (!existsSync(dir)) continue;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const file = join(dir, entry.name, "contract.json");
      if (entry.isDirectory() && existsSync(file)) files.push(file);
    }
  }
  return files
    .map((file) => ({ file, contract: JSON.parse(readFileSync(file, "utf8")) }))
    .sort((a, b) => (a.contract.asset < b.contract.asset ? -1 : a.contract.asset > b.contract.asset ? 1 : 0));
}

function tracked(entries, fields) {
  return (entries ?? []).map((entry) => {
    const out = { name: entry.name, status: entry.status };
    for (const field of fields) if (field in entry) out[field] = entry[field];
    return out;
  });
}

/** A name's key within its asset: "DEF-upper_arm.L" is upper_armL, "Bossy_Idle" is Idle. */
function semanticKey(name, asset) {
  const owner = asset.split("_").map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join("");
  const lod = LOD_PREFIX.exec(name)[0];
  const rest = name.slice(lod.length).replace(TYPE_PREFIX, "");
  return lod + loadedName(rest.startsWith(`${owner}_`) ? rest.slice(owner.length + 1) : rest);
}

/**
 * { keyOf(item): valueOf(item) }. A shared key stops the build, and so does a key that is not
 * an identifier, unless it is one the contract wrote itself (an island id such as "home-farm").
 */
function keyed(items, keyOf, valueOf, where, { asWritten = false } = {}) {
  const out = {};
  for (const item of items) {
    const key = keyOf(item);
    if (!asWritten && !KEY.test(key)) throw new Error(`assets:gen: ${where}: ${JSON.stringify(key)} cannot be a key`);
    if (Object.hasOwn(out, key)) throw new Error(`assets:gen: ${where}: two names share the key ${JSON.stringify(key)}`);
    out[key] = valueOf(item);
  }
  return out;
}

/** Throws when two of these node and bone names would load as one. */
function assertDistinctWhenLoaded(names, asset) {
  const seen = new Map();
  for (const name of names) {
    const loaded = loadedName(name);
    if (seen.has(loaded)) throw new Error(`assets:gen: ${asset}: ${seen.get(loaded)} and ${name} both load as ${loaded}`);
    seen.set(loaded, name);
  }
}

const isNameList = (value, isNode) =>
  Array.isArray(value) && value.length > 0 && value.every((item) => typeof item === "string" && isNode(item));

/** The runtime block for play: prose "note" keys dropped, names as loaded, lists keyed (see above). */
function compileRuntime(value, asset, isNode) {
  const where = `${asset} runtime`;
  const compile = (inner) => compileRuntime(inner, asset, isNode);
  if (typeof value === "string") return isNode(value) ? loadedName(value) : value;
  if (isNameList(value, isNode)) {
    const stems = new Set(value.map((name) => SIDED.exec(name)?.[1]));
    const sided = stems.size === 1 && !stems.has(undefined);
    return keyed(value, (name) => (sided ? SIDED.exec(name)[2] : semanticKey(name, asset)), loadedName, where);
  }
  if (Array.isArray(value)) {
    if (value.length > 0 && value.every((item) => typeof item?.node === "string")) {
      return keyed(value, (item) => semanticKey(item.node, asset), compile, where);
    }
    return value.map(compile);
  }
  if (value && typeof value === "object") {
    const pairs = Object.entries(value)
      .filter(([field]) => field !== "note")
      .flatMap(([field, inner]) =>
        field === "nodes" && isNameList(inner, isNode) ? Object.entries(compile(inner)) : [[field, compile(inner)]],
      );
    return keyed(pairs, ([field]) => field, ([, inner]) => inner, where, { asWritten: true });
  }
  return value;
}

/** The generated entry for one contract. */
export function compile(contract, file) {
  const { asset } = contract;
  if (!IDENTIFIER.test(asset)) {
    throw new Error(`assets:gen: asset name ${JSON.stringify(asset)} in ${file} is not snake_case`);
  }
  const nodes = contract.nodes ?? [];
  const bones = contract.bones ?? [];
  const sockets = tracked(contract.sockets, ["bone", "parent"]);
  const proxies = tracked(contract.proxies, ["bone", "parent"]);
  const nodeNames = [...nodes, ...bones, ...sockets.map((s) => s.name), ...proxies.map((p) => p.name)];
  assertDistinctWhenLoaded(nodeNames, asset);
  const known = new Set(nodeNames);

  const names = (list, valueOf, what) => keyed(list, (name) => semanticKey(name, asset), valueOf, `${asset} ${what}`);
  const entries = (list, valueOf, what) => keyed(list, (e) => semanticKey(e.name, asset), valueOf, `${asset} ${what}`);
  const loaded = (e) =>
    Object.fromEntries(Object.entries(e).map(([field, v]) => [field, ["name", "bone", "parent"].includes(field) ? loadedName(v) : v]));

  return {
    asset,
    source: relative(ROOT, file).split(sep).join("/"),
    nodes: names(nodes, loadedName, "nodes"),
    bones: names(bones, loadedName, "bones"),
    morphs: names(contract.morphs ?? [], asAuthored, "morphs"),
    materials: names(contract.materials ?? [], asAuthored, "materials"),
    clips: entries(tracked(contract.clips, ["loop"]), asAuthored, "clips"),
    sockets: entries(sockets, loaded, "sockets"),
    proxies: entries(proxies, loaded, "proxies"),
    runtime: compileRuntime(contract.runtime ?? {}, asset, (name) => known.has(name)),
  };
}

/** The whole generated module. */
export function render(sources = contractFiles()) {
  const compiled = sources.map(({ file, contract }) => compile(contract, file));
  const lines = [
    "// Generated by scripts/assets/gen.mjs (npm run assets:gen) from art/**/contract.json. Do not edit.",
    "// Node, bone, socket and proxy names are spelled as three.js loads them; morph, material and clip",
    "// names as authored. Lists are keyed by meaning, so code reads names here and never writes them.",
    "",
  ];
  for (const entry of compiled) {
    lines.push(`export const ${entry.asset} = ${JSON.stringify(entry, null, 2)} as const;`, "");
  }
  lines.push(`export const ASSET_CONTRACTS = { ${compiled.map((e) => e.asset).join(", ")} } as const;`, "");
  lines.push("export type AssetName = keyof typeof ASSET_CONTRACTS;", "");
  return lines.join("\n");
}

function main(args) {
  const text = render();
  if (args.includes("--check")) {
    const current = existsSync(OUT) ? readFileSync(OUT, "utf8") : "";
    if (current !== text) {
      console.error(`assets:gen: ${relative(ROOT, OUT)} is stale; run npm run assets:gen`);
      process.exit(1);
    }
    console.log(`assets:gen: ${relative(ROOT, OUT)} is current`);
    return;
  }
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, text);
  console.log(`assets:gen: wrote ${relative(ROOT, OUT)}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main(process.argv.slice(2));
