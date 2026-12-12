"""Bossy's game build (AGENTS.md 6.5): low-poly parts, one atlas, materials, joins.

Order: LowPoly parts -> mouth decal -> per-part UV unwrap and texel density,
one packed layout -> atlas painted from the exact shapes -> materials ->
joins into the shipped meshes -> (rigged builds) morphs, armature, weights.

Shipped objects:
  GEO_Bossy_Body, GEO_Bossy_Face (lids, brows, mouth; 9 morphs)  M_Bossy_Fur (sheen)
  GEO_Bossy_Kit (vest, straps, hat, pack, rotor arms, clipboard)  M_Bossy_Kit
  GEO_Bossy_Eye.L / .R                                           M_Bossy_Eye (clear coat)
  GEO_Bossy_LED                                                  M_Bossy_LED (emissive)
  GEO_Bossy_Rotor.FL/FR/BL/BR, origin on the spin axis           M_Bossy_Kit
  FX_Bossy_Blur.FL/FR/BL/BR (hidden; shown when rotors spin)     M_Bossy_RotorBlur
"""
import time
from dataclasses import dataclass
from pathlib import Path

import bpy
import numpy as np

from lib import materials, meshing, uvmap
from lib.palette import Palette

from . import atlas, morphs, mouth, skin
from . import kit as K
from .body import BodyShape
from .face import Face
from .kit import Kit
from .lowpoly import LowPoly, triangles

ART_DIR = Path(__file__).resolve().parents[2]
TEXTURE_DIR = ART_DIR / "build" / "textures"
TRIANGLE_BUDGET = 12_000
# texel density per part family, relative to the body (eyes and print need the detail)
WEIGHTS = {"body": 1.0, "lids": 1.0, "brows": 1.0, "mouth": 2.0, "hat": 1.0, "vest": 1.0, "straps": 0.8,
           "pack": 0.8, "rotor_arm": 0.6, "rotor": 0.6, "board": 0.8, "clip": 1.0, "paper": 2.0, "eye": 4.0}
CUSTOM_UV = {"eye", "paper", "mouth"}       # keep their own layouts; packing only moves and scales them
OFF_ATLAS = {"led", "blur"}
MATERIAL_OF = {"body": "fur", "lids": "fur", "brows": "fur", "mouth": "fur", "eye": "eye", "led": "led",
               "blur": "blur"}              # every other part uses "kit"
FACE_PARTS = ("lids", "brows", "mouth")
KIT_PARTS = ("vest", "straps", "hat", "pack", "rotor_arm.FL", "rotor_arm.FR", "rotor_arm.BL", "rotor_arm.BR",
             "board", "clip", "paper")
FUR_SHEEN = tuple(0.55 * c for c in (1.0, 0.97, 0.92))   # the review fur's sheen weight x tint
FUR_SHEEN_ROUGHNESS = 0.35
EYE_COAT_ROUGHNESS = 0.02


@dataclass
class Build:
    root: bpy.types.Object
    objects: dict          # shipped object name -> object
    ranges: dict           # joined object name -> {part key: (first vertex, end vertex)}
    shape: BodyShape
    face: Face
    kit: Kit


def family(key: str) -> str:
    return key.split(".")[0]


def build(pal: Palette, rigged: bool = False) -> Build:
    t0 = time.time()
    shape = BodyShape()
    face = Face(shape)
    kit = Kit(shape)
    parts = LowPoly(shape, face, kit).build()
    parts["mouth"] = mouth.build(parts["body"], WEIGHTS["mouth"])
    paper_uv(parts["paper"])

    t = time.time()
    layout(parts)
    print(f"game: UV layout in {time.time() - t:.1f} s")
    for key, obj in parts.items():
        if family(key) not in OFF_ATLAS:
            print(f"game: {key}: texel {1000.0 * uvmap.texel_size(obj, atlas.BASE_SIZE):.2f} mm")

    on_atlas = {k: o for k, o in parts.items() if family(k) not in OFF_ATLAS}
    images = atlas.paint(on_atlas, atlas.specs(shape, face, kit, pal), atlas.occluders(shape, face, kit),
                         TEXTURE_DIR)
    mats = make_materials(images, pal)
    for key, obj in parts.items():
        obj.data.materials.clear()
        obj.data.materials.append(mats[MATERIAL_OF.get(family(key), "kit")])

    objects, ranges = {}, {}
    objects["GEO_Bossy_Face"], ranges["GEO_Bossy_Face"] = join("GEO_Bossy_Face", parts, FACE_PARTS)
    objects["GEO_Bossy_Kit"], ranges["GEO_Bossy_Kit"] = join("GEO_Bossy_Kit", parts, KIT_PARTS)
    for key, obj in parts.items():
        if key not in FACE_PARTS and key not in KIT_PARTS:
            objects[obj.name] = obj
    for obj in objects.values():
        uv_only(obj)

    if rigged:
        morphs.add(objects["GEO_Bossy_Face"], ranges["GEO_Bossy_Face"], face, shape, objects["GEO_Bossy_Body"])
        root = skin.armature(shape, kit)
        skin.skin(objects, ranges, root, shape)
    else:
        root = bpy.data.objects.new("RIG_Bossy", None)
        bpy.context.scene.collection.objects.link(root)
        for obj in objects.values():
            obj.parent = root
    report(objects)
    print(f"game: built in {time.time() - t0:.1f} s")
    return Build(root, objects, ranges, shape, face, kit)


def paper_uv(obj: bpy.types.Object) -> None:
    """The sheet's quad maps the whole print: UVMap (packed later) and Local (kept for painting)."""
    corners = np.array([[0.0, 0.0], [1.0, 0.0], [1.0, 1.0], [0.0, 1.0]], dtype=np.float32)
    me = obj.data
    if len(me.loops) != 4:
        raise ValueError(f"game: the paper should be one quad, it has {len(me.loops)} corners")
    for name in ("UVMap", "Local"):
        me.uv_layers.new(name=name).data.foreach_set("uv", corners.ravel())
    me.uv_layers.active = me.uv_layers["UVMap"]


def layout(parts: dict) -> None:
    objs = []
    for key, obj in parts.items():
        fam = family(key)
        if fam in OFF_ATLAS:
            continue
        if fam not in CUSTOM_UV:
            uvmap.smart_unwrap(obj)
        if fam != "mouth":                    # the mouth's UVs already stand for its open size
            uvmap.set_density(obj, WEIGHTS[fam])
        objs.append(obj)
    uvmap.pack(objs)
    shared = uvmap.overlaps(objs, atlas.BASE_SIZE)
    if shared:
        raise ValueError(f"game: {shared} atlas texels lie under two UV triangles")
    print("game: no atlas texel lies under two UV triangles")


def make_materials(images: dict, pal: Palette) -> dict:
    blur = K.blur_material(pal)
    blur.name = "M_Bossy_RotorBlur"
    return {
        "fur": materials.atlas("M_Bossy_Fur", images, sheen=FUR_SHEEN, sheen_roughness=FUR_SHEEN_ROUGHNESS),
        "kit": materials.atlas("M_Bossy_Kit", images),
        "eye": materials.atlas("M_Bossy_Eye", images, coat_roughness=EYE_COAT_ROUGHNESS),
        "led": materials.standard("M_Bossy_LED", pal["bossy.led"], roughness=0.2, emission=pal["bossy.led"],
                                  strength=6.0),
        "blur": blur,
    }


def join(name: str, parts: dict, keys: tuple) -> tuple:
    ranges, start = {}, 0
    for key in keys:
        n = len(parts[key].data.vertices)
        ranges[key] = (start, start + n)
        start += n
    return meshing.join(name, [parts[k] for k in keys]), ranges


def uv_only(obj: bpy.types.Object) -> None:
    """Drop every UV map but UVMap (Local exists only for painting)."""
    me = obj.data
    for layer in [layer for layer in me.uv_layers if layer.name != "UVMap"]:
        me.uv_layers.remove(layer)


def report(objects: dict) -> int:
    total = 0
    for name, obj in sorted(objects.items()):
        n = triangles(obj)
        total += n
        print(f"game: {name}: {n} triangles, {len(obj.data.vertices)} vertices")
    print(f"game: total {total} triangles (budget {TRIANGLE_BUDGET})")
    if total > TRIANGLE_BUDGET:
        raise ValueError(f"game: {total} triangles is over the {TRIANGLE_BUDGET} budget")
    return total
