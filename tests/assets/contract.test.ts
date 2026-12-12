// @vitest-environment node
/**
 * Assets in sync (AGENTS.md 6.7). For every GLB in lib/assets/manifest.generated.json:
 * the generated contract module and manifest are current, the file matches its entry,
 * three.js loads it with every built generated name in it and no planned one, it stays
 * within budget with embedded WebP images only, its sourceHash still matches the scripts
 * that built it (a contract's "sources" folders included), and Bossy's shipped bytes or
 * sources carry the founder's approval.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { type Bone, type Mesh, PropertyBinding } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { describe, expect, it, vi } from "vitest";
import { ASSET_CONTRACTS, ASSET_MANIFEST, type AssetName, type ManifestEntry } from "@/lib/assets/contracts";
import { compile } from "../../scripts/assets/gen.mjs";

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
  const contract = JSON.parse(readFileSync(join(assetDir, "contract.json"), "utf8")) as { readonly sources?: readonly string[] };
  const folders = [assetDir, ...(contract.sources ?? []).map((folder) => join(ROOT, folder))];
  const found = [join(blender, "build.py"), join(ROOT, "art", "palette.json"), ...files(join(blender, "lib"), [".py"]), ...folders.flatMap((folder) => files(folder, [".py", ".json"]))];
  const inputs = [...new Set(found)]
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

/** The GLB as play gets it, from three's GLTFLoader. Node cannot decode images, so decoding is stubbed. */
async function loadScene(path: string) {
  vi.stubGlobal("self", globalThis);
  vi.stubGlobal("createImageBitmap", async () => ({ width: 1, height: 1, close() {} }));
  try {
    const data = readFileSync(path);
    const buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
    return await new GLTFLoader().parseAsync(buffer, "");
  } finally {
    vi.unstubAllGlobals();
  }
}

describe("generated asset files", () => {
  it.each(["gen.mjs", "optimize.mjs"])("scripts/assets/%s --check passes", (script) => {
    expect(() => execFileSync(process.execPath, [join("scripts", "assets", script), "--check"], { cwd: ROOT, stdio: "pipe" })).not.toThrow();
  });
});

describe("scripts/assets/gen.mjs", () => {
  const source = join(ROOT, "art", "blender", "test_isle", "contract.json");

  it("refuses two names that three.js loads as one", () => {
    const contract = { asset: "test_isle", nodes: ["GEO_TestIsle_Rotor.FL", "GEO_TestIsle_RotorFL"] };
    expect(() => compile(contract, source)).toThrow(/GEO_TestIsle_Rotor\.FL and GEO_TestIsle_RotorFL/);
  });

  it("keeps the parent of a rig-less socket or proxy", () => {
    const contract = {
      asset: "test_isle",
      nodes: ["RIG_TestIsle"],
      sockets: [{ name: "SOCK_TestIsle_Field", parent: "RIG_TestIsle", status: "built", use: "prose" }],
    };
    expect(compile(contract, source).sockets).toEqual({ Field: { name: "SOCK_TestIsle_Field", parent: "RIG_TestIsle", status: "built" } });
  });

  it("keeps the runtime's own keys as written, such as island ids", () => {
    const contract = { asset: "test_isle", nodes: ["GEO_TestIsle_Static"], runtime: { islands: { "home-farm": { proxy: "GEO_TestIsle_Static" } } } };
    expect(compile(contract, source).runtime).toEqual({ islands: { "home-farm": { proxy: "GEO_TestIsle_Static" } } });
  });

  it("keys an LOD1 node apart from its full-detail twin", () => {
    const contract = { asset: "test_isle", nodes: ["GEO_TestIsle_Wheat", "LOD1_TestIsle_Wheat"] };
    expect(compile(contract, source).nodes).toEqual({ Wheat: "GEO_TestIsle_Wheat", LOD1_Wheat: "LOD1_TestIsle_Wheat" });
  });

  it("refuses two names that share a key", () => {
    const contract = { asset: "test_isle", nodes: ["GEO_TestIsle_Static", "FX_TestIsle_Static"] };
    expect(() => compile(contract, source)).toThrow(/share the key "Static"/);
  });
});

describe("Bossy's names for play", () => {
  it("are keyed by meaning and spelled as three.js loads them", () => {
    const { nodes, bones, sockets, morphs, runtime } = ASSET_CONTRACTS.bossy;
    expect(nodes.Body).toBe("GEO_Bossy_Body");
    expect(bones.upper_armL).toBe("DEF-upper_armL");
    expect(sockets.HandL).toMatchObject({ name: "SOCK_Bossy_HandL", bone: "DEF-handL" });
    expect(runtime.rotors.FL).toBe("GEO_Bossy_RotorFL");
    expect(runtime.rotors.blurDiscs.BR).toBe("FX_Bossy_BlurBR");
    expect(runtime.eyes.L).toBe("GEO_Bossy_EyeL");
    expect(runtime.eyes.bones.R).toBe("DEF-eyeR");
    expect(runtime.lookAt.bones.neck).toBe("DEF-neck");
    expect(runtime.led.node).toBe("GEO_Bossy_LED");
    expect(morphs.BlinkL).toBe("Blink.L"); // three keeps morph target names as authored
  });
});

const shipped = Object.entries(ASSET_MANIFEST) as Array<[AssetName, ManifestEntry]>;

describe.each(shipped)("%s", (asset, entry) => {
  const contract = ASSET_CONTRACTS[asset];
  const source = JSON.parse(readFileSync(join(ROOT, contract.source), "utf8")) as { budgets?: { triangles?: number; bytes?: number } };
  const path = join(ROOT, "public", entry.file);
  const gltf = readGltf(path);
  const byStatus = (list: Readonly<Record<string, { readonly name: string; readonly status: string }>>, status: string) =>
    Object.values(list).filter((item) => item.status === status).map((item) => item.name);

  it("matches its manifest entry", () => {
    const data = readFileSync(path);
    expect(data.length).toBe(entry.bytes);
    expect(createHash("sha256").update(data).digest("hex")).toBe(entry.sha256);
    expect(triangles(gltf)).toBe(entry.triangles);
  });

  it("loads in three.js with every built name and no planned one", async () => {
    const { scene, animations } = await loadScene(path);
    const objects = new Set<string>();
    const bones = new Set<string>();
    const morphs = new Set<string>();
    const materials = new Set<string>();
    scene.traverse((object) => {
      objects.add(object.name);
      if ((object as Bone).isBone) bones.add(object.name);
      const mesh = object as Mesh;
      if (!mesh.isMesh) return;
      Object.keys(mesh.morphTargetDictionary ?? {}).forEach((morph) => morphs.add(morph));
      [mesh.material].flat().forEach((material) => materials.add(material.name));
    });
    const clips = new Set(animations.map((clip) => clip.name));
    const nodeNames = [...Object.values(contract.nodes), ...byStatus(contract.sockets, "built"), ...byStatus(contract.proxies, "built")];

    expect(missing(nodeNames, objects)).toEqual([]);
    expect(missing(Object.values(contract.bones), bones)).toEqual([]);
    expect(missing(Object.values(contract.morphs), morphs)).toEqual([]);
    expect(missing(Object.values(contract.materials), materials)).toEqual([]);
    expect(missing(byStatus(contract.clips, "built"), clips)).toEqual([]);
    expect(present(byStatus(contract.clips, "planned"), clips)).toEqual([]);
    expect(present([...byStatus(contract.sockets, "planned"), ...byStatus(contract.proxies, "planned")], objects)).toEqual([]);
  });

  it("loads each node under a name of its own", () => {
    const loaded = (gltf.nodes ?? []).flatMap((node) => (node.name ? [PropertyBinding.sanitizeNodeName(node.name)] : []));
    expect(loaded.filter((name, index) => loaded.indexOf(name) !== index)).toEqual([]);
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
