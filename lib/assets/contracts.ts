/**
 * Asset contracts and manifest (AGENTS.md 6.7). Import asset names and URLs from here, not from
 * the generated files. Regenerate with `npm run assets:gen` (contracts) and
 * `npm run assets:optimize -- <asset>` (GLB + manifest); tests/assets/contract.test.ts fails while
 * either is stale.
 *
 * Node, bone, socket and proxy names are spelled as three.js loads them (object.name), and every list
 * is keyed by meaning (ASSET_CONTRACTS.bossy.runtime.rotors.FL), so code never writes a name literal.
 */
import manifestJson from "./manifest.generated.json";
import type { AssetName } from "./contracts.generated";

export * from "./contracts.generated";

export interface ManifestEntry {
  /** URL path under public/, e.g. "/assets/models/bossy.4b43f34e.glb"; the name holds the hash, so cache it forever. */
  readonly file: string;
  readonly bytes: number;
  /** Triangles across the mesh nodes, counted at build time. */
  readonly triangles: number;
  readonly sha256: string;
  /** sha256 of the scripts and palette that built the GLB (art/blender/lib/source_hash.py). */
  readonly sourceHash: string;
  /** gltf-transform passes applied; empty while the meshopt step is deferred. */
  readonly transforms: readonly string[];
}

export const ASSET_MANIFEST: Readonly<Partial<Record<AssetName, ManifestEntry>>> = manifestJson;

/** The URL of an asset's GLB, or undefined while the asset has not shipped. */
export function assetUrl(asset: AssetName): string | undefined {
  return ASSET_MANIFEST[asset]?.file;
}
