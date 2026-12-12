"""Bossy's mouth: a thin decal on the muzzle whose shape the morphs change.

The game body leaves the lip line out of its texture (BodyShape.mask with
mouth=False). This decal draws it instead, 1 mm above the low-poly fur, so
Talk_A, Talk_O, Happy, Sulk and Surprised can open, round or curve the mouth
without a mouth cavity in the head. Rows run from the lower lip edge to the
upper lip edge, columns along the lip line. The "Local" UV map holds (s, v):
s from -1 (Bossy's right) to +1 along the line, v from 0 (lower edge) to 1
(upper edge). atlas.py paints dark lips on the outer rows and the mouth
interior between the inner rows, which meet at rest and part as it opens.
"""
from dataclasses import dataclass

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from lib import meshing

from . import anatomy as A

COLUMNS = 13
ROW_V = (0.0, 0.3, 0.7, 1.0)        # lower edge, lower inner, upper inner, upper edge
LIP = (0.0018, 0.0010)              # each lip's thickness at the center and at the corners
LIFT = 0.001                        # decal height above the low-poly fur
UV_SIZE = (0.10, 0.026)             # meters the UV grid stands for: the widest, most open mouth
RAY_START_Y = -0.45


@dataclass(frozen=True)
class Shape:
    half_width: float = 0.050       # corner x
    lift: float = 0.0               # corner rise (+) or drop (-)
    opening: float = 0.0            # gap between the inner rows at the center
    upper_share: float = 0.25       # part of the opening the upper lip takes


SHAPES = {
    "rest": Shape(),
    "Talk_A": Shape(half_width=0.044, opening=0.020),
    "Talk_O": Shape(half_width=0.028, opening=0.016, upper_share=0.35),
    "Surprised": Shape(half_width=0.024, opening=0.013, upper_share=0.35),
    "Happy": Shape(half_width=0.056, lift=0.009, opening=0.004, upper_share=0.2),
    "Sulk": Shape(half_width=0.046, lift=-0.008),
}


def outline(shape: Shape) -> np.ndarray:
    """Front-view (x, z) of every decal vertex, rows in ROW_V order, (rows, columns, 2)."""
    s = np.linspace(-1.0, 1.0, COLUMNS)
    line = np.array(A.MOUTH_LINE)
    center = np.interp(np.abs(s) * line[-1, 0], line[:, 0], line[:, 1]) + shape.lift * s * s
    lip = LIP[0] + (LIP[1] - LIP[0]) * s * s
    gap = shape.opening * np.sqrt(np.clip(1.0 - s * s, 0.0, 1.0))
    upper_inner = center + shape.upper_share * gap
    lower_inner = center - (1.0 - shape.upper_share) * gap
    z = np.stack([lower_inner - lip, lower_inner, upper_inner, upper_inner + lip])
    x = np.broadcast_to(s * shape.half_width, z.shape)
    return np.stack([x, z], axis=-1)


def place(body: bpy.types.Object, xz: np.ndarray) -> np.ndarray:
    """Cast each (x, z) onto the body from the front and lift it off the surface."""
    depsgraph = bpy.context.evaluated_depsgraph_get()
    bvh = BVHTree.FromObject(body, depsgraph)
    mw = body.matrix_world
    inv = mw.inverted()
    normal_mw = mw.to_3x3().inverted().transposed()
    direction = (inv.to_3x3() @ Vector((0.0, 1.0, 0.0))).normalized()
    out = []
    for x, z in xz.reshape(-1, 2):
        hit, normal, _, _ = bvh.ray_cast(inv @ Vector((x, RAY_START_Y, z)), direction)
        if hit is None:
            raise ValueError(f"mouth: no body surface behind ({x:.3f}, {z:.3f})")
        out.append(np.array(mw @ hit) + np.array((normal_mw @ normal).normalized()) * LIFT)
    return np.array(out)


def positions(body: bpy.types.Object, name: str) -> np.ndarray:
    """Decal vertex positions for one of SHAPES, in the order ``build`` creates them."""
    return place(body, outline(SHAPES[name]))


def build(body: bpy.types.Object, weight: float) -> bpy.types.Object:
    """The rest-shape decal. Its UVMap is in meters times ``weight`` (uvmap.pack scales it)."""
    verts = positions(body, "rest")
    rows = len(ROW_V)
    s = np.linspace(-1.0, 1.0, COLUMNS)
    # columns run +X and rows +Z, so (x, z) winding gives faces that point out of the muzzle (-Y)
    quads = [(i * COLUMNS + j, i * COLUMNS + j + 1, (i + 1) * COLUMNS + j + 1, (i + 1) * COLUMNS + j)
             for i in range(rows - 1) for j in range(COLUMNS - 1)]
    p = verts[np.array(quads)]
    if (np.cross(p[:, 1] - p[:, 0], p[:, 3] - p[:, 0])[:, 1] > 0.0).any():
        raise ValueError("mouth: a decal face points into the muzzle")
    local = np.array([[s[j], ROW_V[i]] for i in range(rows) for j in range(COLUMNS)])
    corner_local = np.concatenate([local[list(q)] for q in quads])
    corner_uv = np.stack([(corner_local[:, 0] + 1.0) * 0.5 * UV_SIZE[0], corner_local[:, 1] * UV_SIZE[1]], axis=1)
    me = meshing.polygons_mesh("GEO_Bossy_Mouth", verts, quads, corner_uv * weight)
    layer = me.uv_layers.new(name="Local")
    layer.data.foreach_set("uv", corner_local.astype(np.float32).ravel())
    me.uv_layers.active = me.uv_layers["UVMap"]
    meshing.shade_smooth(me)
    return meshing.new_object("GEO_Bossy_Mouth", me)
