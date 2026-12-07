"""Bossy's 9 face morphs (AGENTS.md 6.5) as shape keys on GEO_Bossy_Face.

GEO_Bossy_Face joins the lids, brows and mouth decal (game.FACE_PARTS), each
a vertex range. Every morph rebuilds a part from the generator its rest
shape came from, so topology and vertex order always match: the lids from
Face.lids_world with other edge angles, the mouth from mouth.SHAPES, and the
brows slid over the forehead at their own height above the head.
"""
from dataclasses import dataclass

import bpy
import numpy as np

from lib import meshing, sdf

from . import mouth
from .body import BodyShape
from .face import BROW_PATH, Face

MORPH_NAMES = ("Blink", "Blink.L", "Blink.R", "Happy", "Sulk", "Surprised", "Talk_A", "Talk_O", "BrowFurrow")
CLOSED = (-6.0, 6.0)           # (upper, lower) edge angles: both lid edges 6 degrees below the eye's center
BROW_INNER_X, BROW_OUTER_X = BROW_PATH[0][0], BROW_PATH[-1][0]
CONFORM_STEPS = 2
BASIS_TOLERANCE = 1e-5         # m: the face mesh must match its generators' rest output
FLAT = 1e-10                   # Newell normal length (twice the area, m^2) below which a face has no direction


@dataclass(frozen=True)
class Brow:
    lift: float = 0.0          # m, the whole brow up the forehead
    tilt: float = 0.0          # m, extra lift at the inner end (negative: inner end down)
    squeeze: float = 0.0       # m, inner end toward the nose


@dataclass(frozen=True)
class Expression:
    lids: tuple = ()           # ((side, (upper, lower)), ...) in degrees; sides left out stay at rest
    brow: Brow = Brow()
    mouth: str = "rest"


def both(upper: float, lower: float) -> tuple:
    return (("L", (upper, lower)), ("R", (upper, lower)))


MORPHS = {
    "Blink": Expression(lids=both(*CLOSED)),
    "Blink.L": Expression(lids=(("L", CLOSED),)),
    "Blink.R": Expression(lids=(("R", CLOSED),)),
    "Happy": Expression(lids=both(26.0, 8.0), brow=Brow(lift=0.002), mouth="Happy"),
    "Sulk": Expression(lids=both(14.0, 24.0), brow=Brow(lift=0.001, tilt=0.004), mouth="Sulk"),
    "Surprised": Expression(lids=both(42.0, 32.0), brow=Brow(lift=0.006), mouth="Surprised"),
    "Talk_A": Expression(mouth="Talk_A"),
    "Talk_O": Expression(mouth="Talk_O"),
    "BrowFurrow": Expression(lids=both(24.0, 22.0), brow=Brow(lift=-0.002, tilt=-0.004, squeeze=0.003)),
}


def brow_positions(P: np.ndarray, brow: Brow, head) -> np.ndarray:
    """Brow vertices moved by ``brow``, then slid back to their own distance from the head."""
    inner = np.clip((BROW_OUTER_X - np.abs(P[:, 0])) / (BROW_OUTER_X - BROW_INNER_X), 0.0, 1.0)
    Q = P.copy()
    Q[:, 2] += brow.lift + brow.tilt * inner
    Q[:, 0] -= np.sign(P[:, 0]) * brow.squeeze * inner
    level = head(P)
    for _ in range(CONFORM_STEPS):
        Q -= (head(Q) - level)[:, None] * sdf.normals(head, Q)
    return Q


def newell(P: np.ndarray, polygons: list) -> np.ndarray:
    """Each polygon's Newell normal (length twice its area)."""
    out = np.empty((len(polygons), 3))
    for i, p in enumerate(polygons):
        a = P[p]
        out[i] = np.cross(a, np.roll(a, -1, axis=0)).sum(axis=0)
    return out


def turned(base: np.ndarray, co: np.ndarray, polygons: list, part_of: np.ndarray) -> int:
    """Faces a morph turns over. A face flat at rest (the closed mouth's interior)
    is judged against the summed normal of its part's other faces."""
    n0, n1 = newell(base, polygons), newell(co, polygons)
    ref = n0.copy()
    flat = np.linalg.norm(n0, axis=1) <= FLAT
    for part in np.unique(part_of[flat]):
        mine = part_of == part
        ref[mine & flat] = n0[mine & ~flat].sum(axis=0)
    shown = np.linalg.norm(n1, axis=1) > FLAT
    return int(((np.einsum("ij,ij->i", n1, ref) <= 0.0) & shown).sum())


def check_basis(actual: np.ndarray, expected: np.ndarray, part: str) -> None:
    if actual.shape != expected.shape or np.abs(actual - expected).max() > BASIS_TOLERANCE:
        raise ValueError(f"morphs: the face's {part} no longer match their generator (rest shape or vertex order)")


def add(obj: bpy.types.Object, ranges: dict, face: Face, shape: BodyShape, body: bpy.types.Object) -> None:
    """Basis plus the 9 morphs on the joined face mesh (before skinning, body at rest)."""
    me = obj.data
    if me.shape_keys is not None:
        raise ValueError(f"morphs: {obj.name} already has shape keys")
    base = meshing.vertices(me)
    lids, brows, decal = (slice(*ranges[k]) for k in ("lids", "brows", "mouth"))
    check_basis(base[lids], face.lids_world()[0], "lids")
    check_basis(base[decal], mouth.positions(body, "rest"), "mouth")
    polygons = meshing.mesh_polygons(me)
    starts = np.array(sorted(start for start, _ in ranges.values()))
    part_of = np.searchsorted(starts, [p[0] for p in polygons], side="right")
    obj.shape_key_add(name="Basis", from_mix=False)
    for name in MORPH_NAMES:
        e = MORPHS[name]
        co = base.copy()
        if e.lids:
            co[lids] = face.lids_world(per_side=dict(e.lids))[0]
        if e.brow != Brow():
            co[brows] = brow_positions(base[brows], e.brow, shape.head)
        if e.mouth != "rest":
            co[decal] = mouth.positions(body, e.mouth)
        moved = float(np.linalg.norm(co - base, axis=1).max())
        if moved == 0.0:
            raise ValueError(f"morphs: {name} moves nothing")
        flipped = turned(base, co, polygons, part_of)
        if flipped:
            raise ValueError(f"morphs: {name} turns {flipped} faces over")
        key = obj.shape_key_add(name=name, from_mix=False)
        key.data.foreach_set("co", co.astype(np.float32).ravel())
        # Blender 5.1 starts a new key at 1.0: left there, the rest face shows all nine
        # morphs at once and the GLB loads with them on (2026-12-08)
        key.value = 0.0
        print(f"morphs: {name}: moves up to {1000.0 * moved:.1f} mm, no face turned over")
