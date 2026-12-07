"""Bossy's face parts as separate meshes: eyeballs, eyelids and brows.

Eyes are spheres turned by the eye bones (AGENTS.md 6.5). Each eyelid is a
spherical shell around its eyeball with an almond-shaped opening; the blink
and expression morphs move the lid edges along that shell, so the lids stay
black fur against the black eye patch and the face needs no dense topology.
Lids and brows carry mask = 1, so they share the body's fur material.
"""
import bpy
import numpy as np
from mathutils import Vector

from lib import meshing, sdf

from . import anatomy as A
from .body import BodyShape, surface_point, unit

# eyelid opening, degrees on the eyeball (0 = straight ahead)
LID_HALF_WIDTH = 52.0          # half-width of the opening at the eye's equator
LID_UPPER = 30.0               # upper lid edge elevation at the center
LID_LOWER = 26.0               # lower lid edge depression at the center
LID_COLUMNS = (-80, -62, -52, -42, -30, -18, -6, 6, 18, 30, 42, 52, 62, 80)
LID_ROWS = (0.0, 0.15, 0.40, 0.70, 1.0)   # from the lid edge to the buried far side
LID_REACH = 80.0               # lids wrap this far around the eyeball
RIM_TUCK = 3.0                 # the rim row folds this many degrees toward the eye ...
RIM_INSET = 0.0016             # ... and sits this much closer to the eyeball

EYE_SEGMENTS, EYE_RINGS = 16, 10

# brows: front-view (x, z) path, inner end first (left side)
BROW_PATH = ((0.034, 1.022), (0.050, 1.032), (0.068, 1.036), (0.086, 1.032), (0.101, 1.022))
BROW_HALF_WIDTH = (0.0085, 0.0045)   # inner end, outer end
BROW_THICKNESS = 0.0045
BROW_LIFT = 0.0012             # brow center above the fur; its base stays buried
BROW_BOUNDS = ((-0.125, -0.19, 0.99), (0.125, -0.07, 1.07))
BROW_VOXEL = 0.0012


def eye_rotation(forward: np.ndarray):
    """Rotation that turns local -Y to ``forward`` and keeps local +Z up."""
    return Vector(forward).to_track_quat("-Y", "Z")


def lid_edges(h: np.ndarray, upper: float, lower: float, half_width: float) -> tuple:
    u = np.clip(1.0 - (h / half_width) ** 2, 0.0, 1.0)
    return upper * u ** 0.55, -lower * u ** 0.65


def lid_grid(upper: float = LID_UPPER, lower: float = LID_LOWER,
             half_width: float = LID_HALF_WIDTH) -> tuple:
    """Vertices (eye-local frame, -Y forward) and quads of one eye's two lids.

    ``upper`` and ``lower`` are the edge angles at the lid center in degrees.
    Morphs call this with other angles and get the same topology back.
    """
    radius = A.EYE_RADIUS + A.LID_GAP
    cols = np.array(LID_COLUMNS, dtype=np.float64)
    up_edge, lo_edge = lid_edges(cols, upper, lower, half_width)
    rows = [(up_edge - RIM_TUCK, radius - RIM_INSET)]
    rows += [(up_edge + f * (LID_REACH - up_edge), radius) for f in LID_ROWS]
    n_upper = len(rows)
    rows.append((lo_edge + RIM_TUCK, radius - RIM_INSET))
    rows += [(lo_edge + f * (-LID_REACH - lo_edge), radius) for f in LID_ROWS]

    h = np.radians(cols)
    verts = []
    for t_deg, r in rows:
        t = np.radians(t_deg)
        verts.append(np.stack([np.cos(t) * np.sin(h), -np.cos(t) * np.cos(h), np.sin(t)], axis=1) * r)
    verts = np.concatenate(verts)

    n_cols = len(cols)
    quads = []
    for start, count in ((0, n_upper), (n_upper, len(rows) - n_upper)):
        for i in range(start, start + count - 1):
            for j in range(n_cols - 1):
                a, b = i * n_cols + j, i * n_cols + j + 1
                quads.append((a, b, b + n_cols, a + n_cols))
    return verts, np.array(quads)


def orient_outward(verts: np.ndarray, quads: np.ndarray, center: np.ndarray) -> np.ndarray:
    """Reverse every quad whose normal points toward ``center``."""
    p = verts[quads]
    n = np.cross(p[:, 1] - p[:, 0], p[:, 3] - p[:, 0])
    inward = np.einsum("ij,ij->i", n, p.mean(axis=1) - center) < 0.0
    out = quads.copy()
    out[inward] = quads[inward][:, ::-1]
    return out


class Face:
    def __init__(self, shape: BodyShape) -> None:
        self.shape = shape
        c, f = shape.eye_center_left, shape.eye_forward_left
        flip = np.array([-1.0, 1.0, 1.0])
        self.eyes = {"L": (c, f), "R": (c * flip, f * flip)}

    def lids_world(self, upper: float = LID_UPPER, lower: float = LID_LOWER,
                   half_width: float = LID_HALF_WIDTH, per_side: dict | None = None) -> tuple:
        """Both lids in Bossy's space. ``per_side`` maps "L"/"R" to (upper, lower)."""
        all_v, all_q, offset = [], [], 0
        for side, (center, forward) in self.eyes.items():
            u, lo = (per_side or {}).get(side, (upper, lower))
            v, q = lid_grid(u, lo, half_width)
            rot = np.array(eye_rotation(forward).to_matrix())
            v = v @ rot.T + center
            all_v.append(v)
            all_q.append(orient_outward(v, q, center) + offset)
            offset += len(v)
        return np.concatenate(all_v), np.concatenate(all_q)

    def build_lids(self, fur: bpy.types.Material) -> bpy.types.Object:
        v, q = self.lids_world()
        me = meshing.to_mesh("GEO_Bossy_Lids", v, q)
        meshing.shade_smooth(me)
        meshing.point_attribute(me, "mask", np.ones(len(v)))
        obj = meshing.new_object("GEO_Bossy_Lids", me)
        obj.data.materials.append(fur)
        return obj

    def build_eyes(self, material: bpy.types.Material) -> list:
        out = []
        for side, (center, forward) in self.eyes.items():
            name = f"GEO_Bossy_Eye.{side}"
            obj = meshing.new_object(name, meshing.uv_sphere(name, A.EYE_RADIUS, EYE_SEGMENTS, EYE_RINGS))
            obj.location = Vector(center)
            obj.rotation_mode = "QUATERNION"
            obj.rotation_quaternion = eye_rotation(forward)
            obj.data.materials.append(material)
            out.append(obj)
        return out

    def brow_sdf(self):
        head = self.shape.head
        path = np.array([surface_point(head, (x, -0.45, z), (0.0, 1.0, 0.0)) for x, z in BROW_PATH])
        dense = np.concatenate([np.linspace(a, b, 4, endpoint=False) for a, b in zip(path[:-1], path[1:])])
        dense = sdf.project(head, np.vstack([dense, path[-1]]))
        normals = sdf.normals(head, dense)
        dense = dense + normals * BROW_LIFT
        n = len(dense)
        parts = []
        for i in range(n):
            a, b = dense[max(i - 1, 0)], dense[min(i + 1, n - 1)]
            t = unit(b - a)
            nrm = unit(normals[i] - (normals[i] @ t) * t)
            rot = np.column_stack([t, np.cross(nrm, t), nrm])
            s = i / (n - 1)
            half_w = BROW_HALF_WIDTH[0] + (BROW_HALF_WIDTH[1] - BROW_HALF_WIDTH[0]) * s
            half_len = max(0.5 * np.linalg.norm(b - a), 0.004)
            parts.append(sdf.ellipsoid(dense[i], (half_len, half_w, 0.5 * BROW_THICKNESS), rot))
        return sdf.mirror_x(sdf.union(parts, k=0.006))

    def build_brows(self, fur: bpy.types.Material) -> bpy.types.Object:
        me = meshing.sdf_mesh("GEO_Bossy_Brows", self.brow_sdf(), *BROW_BOUNDS, BROW_VOXEL)
        meshing.point_attribute(me, "mask", np.ones(len(me.vertices)))
        obj = meshing.new_object("GEO_Bossy_Brows", me)
        obj.data.materials.append(fur)
        return obj
