#!/usr/bin/env node
/**
 * assets:optimize: publish built assets to public/assets/models/<asset>.<hash8>.glb
 * and record them in lib/assets/manifest.generated.json (AGENTS.md 6.7).
 *
 *   npm run assets:optimize -- <asset>...   publish art/build/<asset>.glb
 *   node scripts/assets/optimize.mjs --check   exit 1 if the manifest and the files disagree
 *
 * Input is what `npm run art:build -- <asset>` leaves in art/build: the GLB and its
 * report (sourceHash, sha256, facts). Today the GLB is copied unchanged and its
 * manifest entry says so ("transforms": []): the gltf-transform passes (dedup, prune,
 * weld, resample, meshopt) wait on the meshoptimizer ruling, which the 2026-12-08
 * breadth-first ruling defers. A GLB over its contract's byte budget is refused.
 * Publishing an asset again replaces its previous hashed file, which git history keeps.
 *
 * Node builtins, plus three through gen.mjs.
 */
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { ROOT, contractFiles } from "./gen.mjs";

export const BUILD = join(ROOT, "art", "build");
export const MODELS = join(ROOT, "public", "assets", "models");
export const MANIFEST = join(ROOT, "lib", "assets", "manifest.generated.json");
const URL_PREFIX = "/assets/models/";

export const sha256 = (data) => createHash("sha256").update(data).digest("hex");

export function readManifest() {
  return existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, "utf8")) : {};
}

function writeManifest(manifest) {
  const sorted = Object.fromEntries(Object.keys(manifest).sort().map((asset) => [asset, manifest[asset]]));
  mkdirSync(dirname(MANIFEST), { recursive: true });
  writeFileSync(MANIFEST, `${JSON.stringify(sorted, null, 2)}\n`);
}

function contractFor(asset) {
  const found = contractFiles().find(({ contract }) => contract.asset === asset);
  if (!found) throw new Error(`assets:optimize: no contract.json names asset ${JSON.stringify(asset)}`);
  return found.contract;
}

/** Copy one built asset into public/assets/models and return its manifest entry. */
export function publish(asset, previous) {
  const report = JSON.parse(readFileSync(join(BUILD, `${asset}.report.json`), "utf8"));
  const data = readFileSync(join(BUILD, `${asset}.glb`));
  const digest = sha256(data);
  if (report.asset !== asset || report.glb.sha256 !== digest || report.glb.bytes !== data.length) {
    throw new Error(`assets:optimize: art/build/${asset}.glb does not match its report; rebuild it`);
  }
  const budget = contractFor(asset).budgets?.bytes;
  if (budget !== undefined && data.length > budget) {
    throw new Error(`assets:optimize: ${asset}.glb is ${data.length} bytes, over its budget of ${budget}`);
  }
  const name = `${asset}.${digest.slice(0, 8)}.glb`;
  mkdirSync(MODELS, { recursive: true });
  copyFileSync(join(BUILD, `${asset}.glb`), join(MODELS, name));
  const old = previous?.file?.startsWith(URL_PREFIX) ? join(MODELS, previous.file.slice(URL_PREFIX.length)) : null;
  if (old && old !== join(MODELS, name) && existsSync(old)) rmSync(old);
  const { triangles } = report.facts;
  return { file: `${URL_PREFIX}${name}`, bytes: data.length, triangles, sha256: digest, sourceHash: report.sourceHash, transforms: [] };
}

/** Every disagreement between the manifest, the files and the contracts. */
export function problems(manifest = readManifest()) {
  const out = [];
  const listed = new Set();
  const assets = new Set(contractFiles().map(({ contract }) => contract.asset));
  for (const [asset, entry] of Object.entries(manifest)) {
    if (!assets.has(asset)) out.push(`${asset}: no contract.json names it`);
    if (!entry.file.startsWith(URL_PREFIX)) {
      out.push(`${asset}: ${entry.file} is not under ${URL_PREFIX}`);
      continue;
    }
    const name = entry.file.slice(URL_PREFIX.length);
    listed.add(name);
    const path = join(MODELS, name);
    if (!existsSync(path)) {
      out.push(`${asset}: ${relative(ROOT, path)} is missing`);
      continue;
    }
    const data = readFileSync(path);
    if (data.length !== entry.bytes || sha256(data) !== entry.sha256) {
      out.push(`${asset}: ${relative(ROOT, path)} differs from its manifest entry`);
    }
  }
  const files = existsSync(MODELS) ? readdirSync(MODELS).filter((f) => f.endsWith(".glb")) : [];
  out.push(...files.filter((f) => !listed.has(f)).map((f) => `public/assets/models/${f} is in no manifest entry`));
  return out;
}

function main(args) {
  if (args.includes("--check")) {
    const found = problems();
    if (found.length) {
      console.error(`assets:optimize: ${found.length} problem(s):\n  ${found.join("\n  ")}`);
      process.exit(1);
    }
    console.log("assets:optimize: manifest and files agree");
    return;
  }
  if (args.length === 0) {
    console.error("usage: npm run assets:optimize -- <asset>... | --check");
    process.exit(2);
  }
  const manifest = readManifest();
  for (const asset of args) {
    manifest[asset] = publish(asset, manifest[asset]);
    console.log(`assets:optimize: ${asset} -> public${manifest[asset].file} (${manifest[asset].bytes} bytes, copied unchanged)`);
  }
  writeManifest(manifest);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main(process.argv.slice(2));
