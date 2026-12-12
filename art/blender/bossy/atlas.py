"""Bossy's texture atlas (AGENTS.md 6.5): 1024² base colour + normal, 512² ORM.

Every part's UV islands share one layout. Each texel is painted at the
matching point of the part's exact signed-distance surface, so the low-poly
mesh carries the review build's look:
- base colour: the panda mask (black and white fur), kit colours, the vest's
  reflective bands, irises, the mouth decal and the clipboard sheet;
- normal: the exact surface normal in the mesh's MikkTSpace tangent frame;
- ORM: R ambient occlusion (distance-field AO over the whole character),
  G roughness, B metallic.
"""
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Callable

import numpy as np

from lib import sdf, texture
from lib.palette import Palette
from lib.sdf import smoothstep

from . import anatomy as A
from . import kit as K
from .body import BodyShape
from .face import BROW_BOUNDS, Face
from .kit import Kit
from .lowpoly import BODY_BOUNDS, arm_bounds, hat_bounds, pack_bounds

BASE_SIZE, ORM_SIZE = 1024, 512
DILATE = {BASE_SIZE: 16, ORM_SIZE: 8}
PROJECT_ITERS = 2
CHUNK = 100_000
AO_STEPS = 5
AO_NEAR, AO_REACH = 0.01, 0.10      # first sample distance, and how much farther the last one is
AO_FALLOFF = 0.95
AO_STRENGTH = 3.0
IRIS_COS, PUPIL_COS = 0.80, 0.93    # the review eye material's caps (lib/materials.eye)
EMPTY = {"base": (0.5, 0.5, 0.5), "normal": (0.5, 0.5, 1.0), "orm": (1.0, 0.8, 0.0)}
FLAT_NORMAL = (0.5, 0.5, 1.0)
P, N, T, B, LOCAL, INDEX = slice(0, 3), slice(3, 6), slice(6, 9), slice(9, 12), slice(12, 14), 14


@dataclass(frozen=True)
class Spec:
    surface: Callable | None        # exact surface; None keeps the mesh's own normals
    paint: Callable                 # (points, normals, local uv) -> (rgb, roughness, metallic)


# ---------------------------------------------------------------- painters

def rgb(pal: Palette, key: str) -> np.ndarray:
    return np.array(pal[key][:3])


def solid(color: np.ndarray, roughness: float, metallic: float = 0.0) -> Callable:
    def paint(points, normals, local):
        n = len(points)
        return np.tile(color, (n, 1)), np.full(n, roughness), np.full(n, metallic)
    return paint


def fur(shape: BodyShape, pal: Palette) -> Callable:
    white, black = rgb(pal, "bossy.furWhite"), rgb(pal, "bossy.furBlack")

    def paint(points, normals, local):
        m = shape.mask(points, mouth=False)
        return white + (black - white) * m[:, None], 0.82 + (0.68 - 0.82) * m, np.zeros(len(points))
    return paint


def vest(pal: Palette) -> Callable:
    cloth, band = rgb(pal, "bossy.vest"), rgb(pal, "bossy.reflective")

    def paint(points, normals, local):
        b = Kit.vest_bands(points)
        return cloth + (band - cloth) * b[:, None], 0.75 + (0.30 - 0.75) * b, np.zeros(len(points))
    return paint


def eye(pal: Palette, center: np.ndarray, forward: np.ndarray) -> Callable:
    stops = [IRIS_COS - 0.02, IRIS_COS, PUPIL_COS - 0.01, PUPIL_COS]
    colors = np.array([rgb(pal, "bossy.eyeSclera"), rgb(pal, "bossy.eyeIris"),
                       rgb(pal, "bossy.eyeIris"), rgb(pal, "bossy.eyePupil")])
    f = forward / np.linalg.norm(forward)

    def paint(points, normals, local):
        c = texture.unit(points - center) @ f
        color = np.stack([np.interp(c, stops, colors[:, i]) for i in range(3)], axis=1)
        return color, np.full(len(points), 0.12), np.zeros(len(points))
    return paint


def mouth(pal: Palette) -> Callable:
    """Dark lips on the outer rows, the mouth interior between the inner rows (mouth.ROW_V)."""
    lip, inside = rgb(pal, "bossy.furBlack"), rgb(pal, "bossy.mouth")

    def paint(points, normals, local):
        v = local[:, 1]
        inner = smoothstep(0.27, 0.31, v) * (1.0 - smoothstep(0.69, 0.73, v))
        depth = 1.0 - 0.45 * smoothstep(0.35, 0.68, v)          # darker under the upper lip
        color = lip * (1.0 - inner)[:, None] + inside * (depth * inner)[:, None]
        return color, 0.60 + (0.45 - 0.60) * inner, np.zeros(len(points))
    return paint


def paper(pal: Palette) -> Callable:
    image = K.paper_image(pal)[..., :3]

    def paint(points, normals, local):
        return texture.bilinear(image, local), np.full(len(points), 0.8), np.zeros(len(points))
    return paint


def specs(shape: BodyShape, face: Face, kit: Kit, pal: Palette) -> dict:
    """What every atlas part looks like, keyed like LowPoly.build's parts."""
    black = rgb(pal, "bossy.furBlack")
    out = {
        "body": Spec(shape.body_closed, fur(shape, pal)),
        "lids": Spec(None, solid(black, 0.68)),
        "brows": Spec(face.brow_sdf(), solid(black, 0.68)),
        "mouth": Spec(None, mouth(pal)),
        "hat": Spec(kit.hat_sdf(K.HAT_STYLE), solid(rgb(pal, "bossy.hat"), 0.32)),
        "vest": Spec(kit.vest_sdf(), vest(pal)),
        "straps": Spec(None, solid(rgb(pal, "bossy.strap"), 0.70)),
        "pack": Spec(kit.pack_sdf(), solid(rgb(pal, "bossy.pack"), 0.45, 0.25)),
        "board": Spec(None, solid(rgb(pal, "bossy.board"), 0.55)),
        "clip": Spec(None, solid(rgb(pal, "bossy.metal"), 0.30, 0.90)),
        "paper": Spec(None, paper(pal)),
    }
    for side, (center, forward) in face.eyes.items():
        out[f"eye.{side}"] = Spec(sdf.sphere(center, A.EYE_RADIUS), eye(pal, center, forward))
    for name, motor in kit.motor_points().items():
        out[f"rotor_arm.{name}"] = Spec(kit.arm_sdf(motor), solid(rgb(pal, "bossy.packDark"), 0.50, 0.30))
        out[f"rotor.{name}"] = Spec(Kit.rotor_sdf(motor, K.ROTOR_SPIN[name]), solid(rgb(pal, "bossy.rotor"), 0.35))
    return out


def occluders(shape: BodyShape, face: Face, kit: Kit) -> list:
    """(field, lo, hi) for ambient occlusion. Each box is grown by the AO reach, so any
    sample a field could occlude is evaluated exactly; samples outside see no occluder."""
    pad = AO_NEAR + AO_REACH + 0.01

    def boxed(f, lo, hi):
        return f, np.asarray(lo, dtype=np.float64) - pad, np.asarray(hi, dtype=np.float64) + pad

    center, rot = kit.board_frame()
    out = [boxed(shape.body_closed, *BODY_BOUNDS), boxed(kit.vest_sdf(), *K.VEST_BOUNDS),
           boxed(kit.hat_sdf(K.HAT_STYLE), *hat_bounds()), boxed(kit.pack_sdf(), *pack_bounds(kit)),
           boxed(face.brow_sdf(), *BROW_BOUNDS),
           boxed(sdf.round_box(center, K.BOARD_HALF, 0.001, rot), center - 0.2, center + 0.2)]
    out += [boxed(kit.arm_sdf(m), *arm_bounds(kit, m)) for m in kit.motor_points().values()]
    out += [boxed(sdf.sphere(c, A.EYE_RADIUS), c - A.EYE_RADIUS, c + A.EYE_RADIUS) for c, _ in face.eyes.values()]
    return out


# --------------------------------------------------------------- painting

def chunked(fn: Callable, *arrays: np.ndarray):
    n = len(arrays[0])
    if n == 0:
        raise ValueError("atlas: nothing to evaluate")
    outs = [fn(*(a[i:i + CHUNK] for a in arrays)) for i in range(0, n, CHUNK)]
    if isinstance(outs[0], tuple):
        return tuple(np.concatenate(parts) for parts in zip(*outs))
    return np.concatenate(outs)


def gather(objs: list) -> tuple:
    """UV triangles and per-corner channels of every object: position, mesh normal,
    tangent, bitangent, Local UV and the object's index (channel layout P..INDEX)."""
    uvs, values = [], []
    for k, obj in enumerate(objs):
        d = texture.corner_data(obj)
        local = d.get("local", np.zeros(d["uv"].shape))
        index = np.full(d["uv"].shape[:2] + (1,), float(k))
        uvs.append(d["uv"])
        values.append(np.concatenate([d["position"], d["normal"], d["tangent"], d["bitangent"], local, index],
                                     axis=2))
    return np.concatenate(uvs), np.concatenate(values)


def texels(uv: np.ndarray, values: np.ndarray, size: int) -> tuple:
    dense, covered = texture.rasterize(uv, values, size)
    ys, xs = np.nonzero(covered)
    return ys, xs, dense[ys, xs]


def on_surface(spec: Spec, points: np.ndarray, normals: np.ndarray) -> tuple:
    if spec.surface is None:
        return points, texture.unit(normals)
    points = chunked(lambda p: sdf.project(spec.surface, p, iters=PROJECT_ITERS), points)
    return points, chunked(lambda p: sdf.normals(spec.surface, p), points)


def union(fields: list, Q: np.ndarray) -> np.ndarray:
    d = np.full(len(Q), np.inf)
    for f, lo, hi in fields:
        inside = np.all((Q >= lo) & (Q <= hi), axis=1)
        if inside.any():
            d[inside] = np.minimum(d[inside], f(Q[inside]))
    return d


def occlusion(points: np.ndarray, normals: np.ndarray, fields: list) -> np.ndarray:
    """Distance-field AO: how much of a short walk along the normal runs into a surface."""
    def one(p, n):
        occ, scale = np.zeros(len(p)), 1.0
        for i in range(AO_STEPS):
            h = AO_NEAR + AO_REACH * i / (AO_STEPS - 1)
            occ += (h - np.clip(union(fields, p + n * h), -h, h)) * scale
            scale *= AO_FALLOFF
        return np.clip(1.0 - AO_STRENGTH * occ, 0.0, 1.0)
    return chunked(one, points, normals)


def finish(values: np.ndarray, covered: np.ndarray, kind: str) -> np.ndarray:
    """Dilate islands into their margins, then fill texels no island reaches."""
    with_reach = np.concatenate([values, covered[..., None].astype(np.float64)], axis=2)
    grown = texture.dilate(with_reach, covered, DILATE[values.shape[0]])
    out = grown[..., :3]
    out[grown[..., 3] < 0.5] = EMPTY[kind]
    return out


def paint(parts: dict, part_specs: dict, fields: list, out_dir: Path) -> dict:
    """Paint every part of ``parts`` (key -> object) and save the three textures."""
    keys = list(parts)
    missing = [k for k in keys if k not in part_specs]
    if missing:
        raise ValueError(f"atlas: no paint spec for {missing}")
    uv, values = gather([parts[k] for k in keys])

    t = time.time()
    base = np.zeros((BASE_SIZE, BASE_SIZE, 3))
    normal = np.zeros((BASE_SIZE, BASE_SIZE, 3))
    covered = np.zeros((BASE_SIZE, BASE_SIZE), dtype=bool)
    ys, xs, v = texels(uv, values, BASE_SIZE)
    index = np.rint(v[:, INDEX]).astype(int)
    for k, key in enumerate(keys):
        sel = np.flatnonzero(index == k)
        if sel.size == 0:
            raise ValueError(f"atlas: {key} covers no texels at {BASE_SIZE}")
        spec = part_specs[key]
        points, normals = on_surface(spec, v[sel, P], v[sel, N])
        color, _, _ = spec.paint(points, normals, v[sel, LOCAL])
        base[ys[sel], xs[sel]] = color
        if spec.surface is None:
            normal[ys[sel], xs[sel]] = FLAT_NORMAL
        else:
            normal[ys[sel], xs[sel]] = texture.encode_normals(normals, v[sel, T], v[sel, B], v[sel, N])
        print(f"atlas: {key}: {sel.size} texels at {BASE_SIZE}")
    covered[ys, xs] = True
    print(f"atlas: base + normal painted in {time.time() - t:.1f} s ({covered.mean():.1%} of the atlas)")

    t = time.time()
    orm = np.zeros((ORM_SIZE, ORM_SIZE, 3))
    covered_orm = np.zeros((ORM_SIZE, ORM_SIZE), dtype=bool)
    ys, xs, v = texels(uv, values, ORM_SIZE)
    index = np.rint(v[:, INDEX]).astype(int)
    for k, key in enumerate(keys):
        sel = np.flatnonzero(index == k)
        if sel.size == 0:
            raise ValueError(f"atlas: {key} covers no texels at {ORM_SIZE}")
        spec = part_specs[key]
        points, normals = on_surface(spec, v[sel, P], v[sel, N])
        _, rough, metal = spec.paint(points, normals, v[sel, LOCAL])
        orm[ys[sel], xs[sel]] = np.stack([occlusion(points, normals, fields), rough, metal], axis=1)
    covered_orm[ys, xs] = True
    print(f"atlas: ORM painted in {time.time() - t:.1f} s")

    maps = {"Base": (finish(base, covered, "base"), True),
            "Normal": (finish(normal, covered, "normal"), False),
            "ORM": (finish(orm, covered_orm, "orm"), False)}
    return {name: texture.save_image(f"T_Bossy_{name}", data, out_dir / f"T_Bossy_{name}.png", color)
            for name, (data, color) in maps.items()}
