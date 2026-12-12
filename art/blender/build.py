"""Headless asset build (AGENTS.md 6.7): build an asset by script, export its GLB,
check the GLB against the asset's contract and write a report.

Usage (from the repo root):
  blender -b --factory-startup --python-exit-code 1 -P art/blender/build.py -- --asset bossy

An asset is whatever a contract.json one level below art/blender or art/islands
names (lib/source_hash.py). Bossy is built by art/blender/bossy; every other
asset by the build(palette) function of the kit.py beside its contract: the
island kits in art/islands/<id>/ and the map in art/blender/archipelago_proxies/.

Writes art/build/<asset>.glb and art/build/<asset>.report.json (art/build is
not committed). The report holds the asset's sourceHash (lib/source_hash.py),
the GLB's sha256 and size, the facts the contract checks and the contract's
planned names; it has no timestamps, so an unchanged source gives an unchanged
report. Any breach of the asset's contract.json (lib/contract.py) exits 1 and
deletes the GLB. Optimising (meshopt, WebP re-encode, hashed name) is the
platform's scripts/assets step.
"""
import argparse
import hashlib
import json
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

import bpy  # noqa: E402

from lib import contract, glb, kit, scene  # noqa: E402
from lib.palette import Palette  # noqa: E402
from lib.source_hash import REPO, assets, source_hash  # noqa: E402

OUT = REPO / "art" / "build"
WEBP_QUALITY = 90
# glTF exporter settings (Blender 5.1's io_scene_gltf2), per AGENTS.md 6.7:
# modifiers applied, deform bones only, morphs, extras, actions; no cameras or lights
EXPORT = {
    "export_format": "GLB",
    "use_selection": True,
    "export_apply": True,
    "export_yup": True,
    "export_texcoords": True,
    "export_normals": True,
    "export_tangents": True,            # the normal map was baked in MikkTSpace; ship the same tangents
                                        # (only assets that budget a normal map: see settings_for)
    "export_materials": "EXPORT",
    "export_image_format": "WEBP",
    "export_image_quality": WEBP_QUALITY,
    "export_skins": True,
    "export_influence_nb": 4,
    "export_all_influences": False,
    "export_def_bones": True,
    "export_morph": True,
    "export_morph_normal": True,
    "export_morph_tangent": False,
    "export_extras": True,
    "export_animations": True,
    "export_animation_mode": "ACTIONS",
    "export_cameras": False,
    "export_lights": False,
}


def parse_args() -> argparse.Namespace:
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    p = argparse.ArgumentParser(prog="build")
    p.add_argument("--asset", required=True, choices=sorted(assets()))
    p.add_argument("--out", default=str(OUT), help="output folder (default art/build)")
    return p.parse_args(argv)


def build(asset: str, folder: Path) -> bpy.types.Object:
    """Build ``asset`` into the empty scene and return its root."""
    if asset == "bossy":
        from bossy import game
        return game.build(Palette(), rigged=True).root
    script = folder / "kit.py"
    if not script.is_file():
        raise ValueError(f"build: no builder for asset {asset!r}: {script} is missing")
    return kit.load_module(script, f"asset_{asset}").build(Palette())


def settings_for(spec: dict) -> dict:
    """The exporter settings for an asset: tangents only when it budgets a normal map
    (the texture-free kits have no UVs to build tangents from)."""
    return {**EXPORT, "export_tangents": "normal" in spec["budgets"]["textures"]}


def export(root: bpy.types.Object, path: Path, settings: dict) -> None:
    objs = [root, *root.children_recursive]
    bpy.context.view_layer.update()   # or it still lists the objects scene.reset() removed, as None
    for obj in bpy.context.view_layer.objects:
        obj.select_set(False)
    for obj in objs:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = root
    known = {p.identifier for p in bpy.ops.export_scene.gltf.get_rna_type().properties}
    unknown = sorted(set(settings) - known)
    if unknown:
        raise ValueError(f"build: this Blender's glTF exporter has no settings {unknown}")
    result = bpy.ops.export_scene.gltf(filepath=str(path), **settings)
    if result != {"FINISHED"} or not path.is_file():
        raise ValueError(f"build: glTF export of {root.name} returned {result}")


def main() -> None:
    args = parse_args()
    folder = assets()[args.asset]
    spec = contract.load(folder / "contract.json")
    out = Path(args.out).resolve()
    out.mkdir(parents=True, exist_ok=True)
    path = out / f"{args.asset}.glb"
    t = time.time()
    scene.reset()
    root = build(args.asset, folder)
    export(root, path, settings_for(spec))
    facts = glb.facts(glb.read(path))
    errors = contract.check(facts, spec)
    if errors:
        path.unlink()
        raise ValueError(f"build: {args.asset}.glb breaks its contract:\n  " + "\n  ".join(errors))
    data = path.read_bytes()
    planned = contract.planned(spec)
    report = {
        "asset": args.asset,
        "sourceHash": source_hash(args.asset),
        "glb": {"path": path.relative_to(REPO).as_posix() if path.is_relative_to(REPO) else str(path),
                "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()},
        "budgets": spec["budgets"],
        "facts": facts,
        "planned": planned,
    }
    (out / f"{args.asset}.report.json").write_text(json.dumps(report, indent=2, sort_keys=True) + "\n")
    print(f"build: {args.asset}.glb {len(data)} bytes, {facts['triangles']} triangles, "
          f"sha256 {report['glb']['sha256'][:12]}, sourceHash {report['sourceHash'][:12]}, "
          f"in {time.time() - t:.1f} s")
    print("build: planned, not in the GLB yet: "
          + ", ".join(f"{len(planned[key])} {key}" for key in sorted(planned)))


if __name__ == "__main__":
    main()
