"""Assemble Bossy: body, face, foreman kit and drone-pack under one root empty."""
import time

import bpy

from lib import materials, meshing
from lib.palette import Palette

from .body import BodyShape
from .face import Face
from .kit import HAT_STYLE, Kit

BODY_BOUNDS = ((-0.53, -0.32, -0.012), (0.53, 0.32, 1.25))
BODY_VOXEL = 0.005
PARTS = ("body", "face", "vest", "hat", "pack", "clipboard")
KIT_PARTS = ("vest", "hat", "pack", "clipboard")


def build(pal: Palette, parts: set | None = None, voxel: float | None = None,
          hat_style: str | None = None) -> bpy.types.Object:
    """Build every part (or only ``parts``) and return the root empty ``RIG_Bossy``."""
    unknown = set(parts or ()) - set(PARTS)
    if unknown:
        raise ValueError(f"assemble: unknown parts {sorted(unknown)}; known parts are {PARTS}")
    want = (lambda name: True) if parts is None else (lambda name: name in parts)
    root = bpy.data.objects.new("RIG_Bossy", None)
    bpy.context.scene.collection.objects.link(root)
    shape = BodyShape()
    fur = materials.fur("M_Fur", pal)

    steps = []
    if want("body"):
        steps.append(("body", lambda: [build_body(shape, fur, voxel or BODY_VOXEL)]))
    if want("face"):
        face = Face(shape)
        steps.append(("face", lambda: face.build_eyes(materials.eye("M_Eye", pal))
                      + [face.build_lids(fur), face.build_brows(fur)]))
    if any(want(p) for p in KIT_PARTS):
        kit = Kit(shape)
        builders = {"vest": kit.build_vest, "hat": lambda p: kit.build_hat(p, hat_style or HAT_STYLE),
                    "pack": kit.build_pack, "clipboard": kit.build_clipboard}
        steps += [(p, (lambda b=builders[p]: b(pal))) for p in KIT_PARTS if want(p)]

    for name, step in steps:
        t = time.time()
        objs = step()
        for obj in objs:
            obj.parent = root
        print(f"assemble: {name}: {len(objs)} objects, {sum(map(triangles, objs))} triangles "
              f"in {time.time() - t:.1f} s")
    return root


def build_body(shape: BodyShape, fur: bpy.types.Material, voxel: float) -> bpy.types.Object:
    me = meshing.sdf_mesh("GEO_Bossy_Body", shape.body, *BODY_BOUNDS, voxel=voxel)
    meshing.point_attribute(me, "mask", shape.mask(meshing.vertices(me)))
    obj = meshing.new_object("GEO_Bossy_Body", me)
    obj.data.materials.append(fur)
    return obj


def triangles(obj: bpy.types.Object) -> int:
    me = obj.data
    me.calc_loop_triangles()
    return len(me.loop_triangles)
