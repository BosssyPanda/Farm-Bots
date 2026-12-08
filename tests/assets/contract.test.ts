// @vitest-environment node
/**
 * Assets in sync (AGENTS.md 6.7). For every GLB in lib/assets/manifest.generated.json:
 * the generated contract module and manifest are current, the file matches its entry,
 * its contract's built names are in it and its planned names are not, it stays within
 * budget with embedded WebP images only, its sourceHash still matches the scripts that
 * built it, and Bossy's shipped bytes or sources carry the founder's approval.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";
import { ASSET_CONTRACTS, ASSET_MANIFEST, type AssetName, type ManifestEntry } from "@/lib/assets/contracts";

const ROOT = process.cwd();
const JSON_CHUNK = 0x4e4f534a;
const TRIANGLES = 4;
const STRIP_OR_FAN = new Set([5, 6]);

interface Primitive {
  readonly indices?: number;
  readonly attributes: Readonly<Record<string, number>>;
  readonly mode?: number;
}
interface Gltf {
  readonly nodes?: ReadonlyArray<{ readonly name?: string; readonly mesh?: number }>;
  readonly meshes?: ReadonlyArray<{ readonly primitives: readonly Primitive[]; readonly extras?: { readonly targetNames?: readonly string[] } }>;
  readonly skins?: ReadonlyArray<{ readonly joints: readonly number[] }>;
  readonly materials?: ReadonlyArray<{ readonly name?: string }>;
  readonly animations?: ReadonlyArray<{ readonly name?: string }>;
  readonly accessors?: ReadonlyArray<{ readonly count: number }>;
  readonly images?: ReadonlyArray<{ readonly uri?: string; readonly mimeType?: string }>;
  readonly buffers?: ReadonlyArray<{ readonly uri?: string }>;
}
interface Approval {
  readonly sourceHash?: string;
  readonly glb?: { readonly sha256: string };
}

function readGltf(path: string): Gltf {
  const data = readFileSync(path);
  if (data.toString("latin1", 0, 4) !== "glTF" || data.readUInt32LE(16) !== JSON_CHUNK) {
    throw new Error(`${path} is not a GLB with a JSON chunk first`);
  }
  return JSON.parse(data.toString("utf8", 20, 20 + data.readUInt32LE(12))) as Gltf;
}

function triangles(gltf: Gltf): number {
  let total = 0;
  for (const node of gltf.nodes ?? []) {
    if (node.mesh === undefined) continue;
    for (const prim of gltf.meshes?.[node.mesh]?.primitives ?? []) {
      const count = gltf.accessors?.[prim.indices ?? prim.attributes.POSITION]?.count ?? 0;
      const mode = prim.mode ?? TRIANGLES;
      if (mode === TRIANGLES) total += Math.floor(count / 3);
      else if (STRIP_OR_FAN.has(mode)) total += Math.max(count - 2, 0);
    }
  }
  return total;
}

function files(dir: string, suffixes: readonly string[]): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "__pycache__" ? [] : files(path, suffixes);
    return suffixes.some((suffix) => entry.name.endsWith(suffix)) ? [path] : [];
  });
}

/** art/blender/lib/source_hash.py, line for line: path, NUL, bytes, NUL over the sorted inputs. */
function sourceHash(assetDir: string): string {
  const blender = join(ROOT, "art", "blender");
  const inputs = [join(blender, "build.py"), join(ROOT, "art", "palette.json"), ...files(join(blender, "lib"), [".py"]), ...files(assetDir, [".py", ".json"])]
    .map((path) => relative(ROOT, path).split(sep).join("/"))
    .sort((a, b) => Buffer.compare(Buffer.from(a, "utf8"), Buffer.from(b, "utf8")));
  const digest = createHash("sha256");
  for (const path of inputs) {
    digest.update(`${path}\0`);
    digest.update(readFileSync(join(ROOT, path)));
    digest.update("\0");
  }
  return digest.digest("hex");
}

const missing = (want: Iterable<string>, have: ReadonlySet<string>) => [...want].filter((name) => !have.has(name));
const present = (unwanted: Iterable<string>, have: ReadonlySet<string>) => [...unwanted].filter((name) => have.has(name));
const named = (list: ReadonlyArray<{ readonly name?: string }> | undefined) => new Set((list ?? []).map((item) => item.name ?? ""));

describe("generated asset files", () => {
  it.each(["gen.mjs", "optimize.mjs"])("scripts/assets/%s --check passes", (script) => {
    expect(() => execFileSync(process.execPath, [join("scripts", "assets", script), "--check"], { cwd: ROOT, stdio: "pipe" })).not.toThrow();
  });
});

const shipped = Object.entries(ASSET_MANIFEST) as Array<[AssetName, ManifestEntry]>;

describe.each(shipped)("%s", (asset, entry) => {
  const contract = ASSET_CONTRACTS[asset];
  const source = JSON.parse(readFileSync(join(ROOT, contract.source), "utf8")) as { budgets?: { triangles?: number; bytes?: number } };
  const path = join(ROOT, "public", entry.file);
  const gltf = readGltf(path);
  const nodes = named(gltf.nodes);
  const clips = named(gltf.animations);
  const bones = new Set((gltf.skins ?? []).flatMap((skin) => skin.joints.map((j) => gltf.nodes?.[j]?.name ?? "")));
  const morphs = new Set((gltf.meshes ?? []).flatMap((mesh) => mesh.extras?.targetNames ?? []));
  const byStatus = (list: ReadonlyArray<{ readonly name: string; readonly status: string }>, status: string) =>
    list.filter((item) => item.status === status).map((item) => item.name);

  it("matches its manifest entry", () => {
    const data = readFileSync(path);
    expect(data.length).toBe(entry.bytes);
    expect(createHash("sha256").update(data).digest("hex")).toBe(entry.sha256);
  });

  it("holds every built name and no planned one", () => {
    expect(missing([...contract.nodes, ...byStatus(contract.sockets, "built"), ...byStatus(contract.proxies, "built")], nodes)).toEqual([]);
    expect(missing(contract.bones, bones)).toEqual([]);
    expect(missing(contract.morphs, morphs)).toEqual([]);
    expect(missing(contract.materials, named(gltf.materials))).toEqual([]);
    expect(missing(byStatus(contract.clips, "built"), clips)).toEqual([]);
    expect(present(byStatus(contract.clips, "planned"), clips)).toEqual([]);
    expect(present([...byStatus(contract.sockets, "planned"), ...byStatus(contract.proxies, "planned")], nodes)).toEqual([]);
  });

  it("stays within budget with embedded WebP images only", () => {
    expect(entry.bytes).toBeLessThanOrEqual(source.budgets?.bytes ?? Infinity);
    expect(triangles(gltf)).toBeLessThanOrEqual(source.budgets?.triangles ?? Infinity);
    expect([...(gltf.images ?? []), ...(gltf.buffers ?? [])].filter((item) => item.uri !== undefined)).toEqual([]);
    expect((gltf.images ?? []).filter((image) => image.mimeType !== "image/webp")).toEqual([]);
  });

  it("was built from the scripts in this tree", () => {
    expect(sourceHash(dirname(join(ROOT, contract.source)))).toBe(entry.sourceHash);
  });

  it.runIf(asset === "bossy")("ships bytes or sources the founder approved", () => {
    const approvals = JSON.parse(readFileSync(join(ROOT, "art", "review", "approvals.json"), "utf8")) as { bossy: Approval[] };
    const approved = approvals.bossy.some((a) => a.glb?.sha256 === entry.sha256 || a.sourceHash === entry.sourceHash);
    expect(approved).toBe(true);
  });
});
