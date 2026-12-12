"""Island kit building blocks for the breadth-first pass (founder ruling 2026-12-08):
low-detail shapes in the diorama palette, laid out where the final art goes
(AGENTS.md 6.6), joined per material so a node costs one draw call per colour.

Island scripts place things in play's coordinates, the ones play's placeholder
(components/world/islands/home-farm/layout.ts) and three.js use: 1 unit = 1 m,
x east, z south, y up, the plateau's top at y = 0 and its centre the origin.
Blender is Z-up with +Y north, so play (x, y, z) is Blender (x, -z, y); the glTF
export (+Y up) turns it back. Every island shares one template: the 18 x 16 m
plateau, the rock keel, the 12 x 8 field socket with tile (0, 0) by Bossy's pad,
and the brass "0,0" stake. Each island's kit.py adds its own landmarks.
"""
import importlib.util
import math
from dataclasses import dataclass, field
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

from . import materials
from .palette import Palette

ISLANDS = Path(__file__).resolve().parents[2] / "islands"   # art/islands

# The shared template (AGENTS.md 6.6; play's layout.ts uses the same numbers)
PLATEAU_W, PLATEAU_D, PLATEAU_T, TURF_T = 18.0, 16.0, 0.5, 0.12
KEEL_DEPTH, KEEL_BOTTOM = 8.0, 0.12
FIELD_X, FIELD_Z, TILES_X, TILES_Y, TILE_M = -5.5, -5.0, 12, 8, 1.0   # tile (0, 0)'s north-west corner
PAD_X, PAD_Z, PAD_R, PAD_H = -6.15, -4.5, 0.45, 0.06
PLATE_R, PLATE_H = 0.3, 0.065
STAKE_R, STAKE_H = 0.04, 0.7
EDGE_W, EDGE_H, BED_H = 0.14, 0.12, 0.02
TICK_W, TICK_H = 0.03, 0.015
FIELD_EXTRAS = {"tilesX": TILES_X, "tilesY": TILES_Y, "tileM": TILE_M}

# Surface response per palette colour; the colours themselves come from art/palette.json "plan"
ROUGHNESS = {"grass": 0.95, "soil": 1.0, "rock": 0.9, "wheat": 0.85, "water": 0.15, "accent": 0.8,
             "sun": 0.4, "skyHorizon": 0.85, "skyTop": 0.6, "ok": 0.6, "err": 0.6}
METALLIC = {"sun": 0.4}                                      # brass
AXES = {"up": Vector((0, 0, 1)), "south": Vector((0, -1, 0)), "east": Vector((1, 0, 0))}


@dataclass(frozen=True)
class Mesh:
    """Vertices in Blender coordinates and faces as tuples of vertex indices."""
    verts: np.ndarray
    faces: tuple

    def moved(self, offset) -> "Mesh":
        return Mesh(self.verts + np.asarray(offset, dtype=float), self.faces)


def at(x: float, z: float, y: float = 0.0) -> np.ndarray:
    """Play's (x east, y up, z south) as a Blender point."""
    return np.array([x, -z, y], dtype=float)


def material_name(key: str) -> str:
    return "M_" + key[0].upper() + key[1:]


def ring(centre, rx: float, ry: float, sides: int, turn_deg: float = 0.0, power: float = 2.0) -> np.ndarray:
    """``sides`` points round ``centre`` on a superellipse (power 2 = ellipse, larger = squarer)."""
    a = math.radians(turn_deg) + 2 * np.pi * np.arange(sides) / sides
    c, s = np.cos(a), np.sin(a)
    e = 2.0 / power
    x = rx * np.sign(c) * np.abs(c) ** e
    y = ry * np.sign(s) * np.abs(s) ** e
    return np.stack([centre[0] + x, centre[1] + y, np.full(sides, centre[2])], axis=1)


def loft(rings: list, apex=None) -> Mesh:
    """Quads between rings of equal length, the first ring capped, the last capped or closed to ``apex``."""
    n = len(rings[0])
    verts = np.concatenate(rings)
    faces = [tuple(range(n))[::-1]]
    for k in range(len(rings) - 1):
        a, b = k * n, (k + 1) * n
        faces += [(a + i, a + (i + 1) % n, b + (i + 1) % n, b + i) for i in range(n)]
    last = (len(rings) - 1) * n
    if apex is None:
        faces.append(tuple(last + i for i in range(n)))
    else:
        top = len(verts)
        verts = np.vstack([verts, np.asarray(apex, dtype=float)])
        faces += [(last + i, last + (i + 1) % n, top) for i in range(n)]
    return Mesh(verts, tuple(faces))


def _turned(verts: np.ndarray, degrees: float, axis: Vector, pivot) -> np.ndarray:
    m = np.array(Matrix.Rotation(math.radians(degrees), 3, axis))
    p = np.asarray(pivot, dtype=float)
    return (verts - p) @ m.T + p


def spin(mesh: Mesh, degrees: float, axis: str, pivot) -> Mesh:
    """``mesh`` turned ``degrees`` about play's "up", "south" or "east" axis through the Blender point
    ``pivot``; about "up", positive turns clockwise seen from above, like a compass bearing."""
    sign = -1.0 if axis == "up" else 1.0
    return Mesh(_turned(mesh.verts, sign * degrees, AXES[axis], pivot), mesh.faces)


def block(x: float, z: float, w: float, d: float, h: float, y: float = 0.0, turn: float = 0.0) -> Mesh:
    """A box ``w`` east-west by ``d`` north-south by ``h`` tall, its base centred on (x, z) at height
    ``y``, turned ``turn`` degrees clockwise seen from above."""
    c = at(x, z, y)
    corners = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    ring = np.array([[c[0] + sx * w / 2, c[1] + sy * d / 2, c[2]] for sx, sy in corners])
    mesh = loft([ring, ring + [0, 0, h]])
    return spin(mesh, turn, "up", c) if turn else mesh


def post(x: float, z: float, r0: float, r1: float, h: float, y: float = 0.0, sides: int = 8,
         turn: float = 0.0, squash: float = 1.0) -> Mesh:
    """A frustum from radius ``r0`` at height ``y`` to ``r1`` at ``y + h`` (``r1`` 0 makes a cone);
    ``squash`` scales the north-south radius."""
    c = at(x, z, y)
    bottom = ring(c, r0, r0 * squash, sides, turn)
    if r1 <= 0:
        return loft([bottom], apex=c + [0, 0, h])
    return loft([bottom, ring(c + [0, 0, h], r1, r1 * squash, sides, turn)])


def prism(points, z: float, t: float) -> Mesh:
    """A flat shape given as play (x, y) points, standing in the vertical plane at z and
    extruded ``t`` southwards (z to z + ``t``): a sail, a sawtooth roof's tooth."""
    front = np.array([at(px, z, py) for px, py in points])
    return loft([front, front + [0, -t, 0]])


def roof(x: float, z: float, w: float, d: float, h: float, y: float, ridge: str = "x",
         overhang: float = 0.15) -> Mesh:
    """A gable roof over a ``w`` x ``d`` footprint: eaves at ``y``, the ridge ``h`` higher, running
    east-west (``ridge="x"``) or north-south (``ridge="z"``)."""
    c = at(x, z, y)
    hw, hd = w / 2 + overhang, d / 2 + overhang
    base = [c + [sx * hw, sy * hd, 0] for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    if ridge == "x":
        tops = [c + [-hw, 0, h], c + [hw, 0, h]]
        faces = ((0, 3, 2, 1), (0, 1, 5, 4), (2, 3, 4, 5), (3, 0, 4), (1, 2, 5))
    else:
        tops = [c + [0, -hd, h], c + [0, hd, h]]
        faces = ((0, 3, 2, 1), (3, 0, 4, 5), (1, 2, 5, 4), (0, 1, 4), (2, 3, 5))
    return Mesh(np.array(base + tops), faces)


_ICOSPHERES: dict = {}


def ball(x: float, z: float, y: float, r: float, up: float | None = None, detail: int = 1) -> Mesh:
    """An icosphere of radius ``r`` (``up`` vertically) centred on (x, y, z)."""
    if detail not in _ICOSPHERES:
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=detail, radius=1.0)
        bm.verts.index_update()
        _ICOSPHERES[detail] = (np.array([v.co[:] for v in bm.verts]),
                               tuple(tuple(v.index for v in f.verts) for f in bm.faces))
        bm.free()
    verts, faces = _ICOSPHERES[detail]
    return Mesh(verts * [r, r, r if up is None else up] + at(x, z, y), faces)


def dome(x: float, z: float, y: float, r: float, rings: int = 4, sides: int = 12) -> Mesh:
    """A hemisphere of radius ``r`` standing on height ``y``."""
    c = at(x, z, y)
    loops = [ring(c + [0, 0, r * math.sin(math.pi / 2 * k / rings)], r * math.cos(math.pi / 2 * k / rings),
                  r * math.cos(math.pi / 2 * k / rings), sides) for k in range(rings)]
    return loft(loops, apex=c + [0, 0, r])


# ---- the shared island template -------------------------------------------------------------

def plateau(ground: str, side: str = "soil") -> list:
    """The 18 x 16 m slab: a turf layer in ``ground`` over a body in ``side``; its top is y = 0."""
    return [(ground, block(0, 0, PLATEAU_W, PLATEAU_D, TURF_T, y=-TURF_T)),
            (side, block(0, 0, PLATEAU_W - 0.04, PLATEAU_D - 0.04, PLATEAU_T - TURF_T, y=-PLATEAU_T))]


def keel(seed: int, points: int = 16, rings: int = 5) -> list:
    """The rock keel under the plateau: rings from a squarish outline just inside the slab down to
    a point ``KEEL_DEPTH`` lower, rounder and smaller each step, jittered by ``seed``."""
    rng = np.random.default_rng(seed)
    loops = []
    for k in range(rings):
        t = k / rings
        scale = 1.0 - (1.0 - KEEL_BOTTOM * 2.5) * t ** 0.8
        centre = np.array([rng.uniform(-0.4, 0.4) * t, rng.uniform(-0.4, 0.4) * t,
                           -PLATEAU_T - KEEL_DEPTH * t ** 1.15])
        loop = ring(centre, (PLATEAU_W / 2 - 0.15) * scale, (PLATEAU_D / 2 - 0.15) * scale, points,
                    turn_deg=360.0 / points / 2, power=8.0 - 5.5 * t)
        if k:
            loop[:, :2] = centre[:2] + (loop[:, :2] - centre[:2]) * rng.uniform(0.88, 1.08, (points, 1))
        loops.append(loop)
    apex = [rng.uniform(-0.3, 0.3), rng.uniform(-0.3, 0.3), -PLATEAU_T - KEEL_DEPTH]
    return [("rock", loft(loops, apex=apex))]


def roots(seed: int, count: int = 7) -> list:
    """Thin roots hanging from under the slab's rim."""
    rng = np.random.default_rng(seed + 1)
    out = []
    for i in range(count):
        a = 2 * math.pi * (i + rng.uniform(0.1, 0.9)) / count
        x, z = 0.82 * PLATEAU_W / 2 * math.cos(a), 0.82 * PLATEAU_D / 2 * math.sin(a)
        length = rng.uniform(1.0, 2.6)
        root = post(x, z, 0.03, 0.07, length, y=-PLATEAU_T - length + 0.2, sides=5)
        out.append(("soil", spin(root, rng.uniform(-12, 12), "east", at(x, z, -PLATEAU_T))))
    return out


def field_parts(edge: str = "wheat") -> list:
    """The field socket's bed and edging (``edge``: wood, or rock on wheat-coloured ground) with a
    brass ruler tick at every tile line, Bossy's charging pad and the brass "0,0" stake on tile
    (0, 0)'s corner."""
    w, d = TILES_X * TILE_M, TILES_Y * TILE_M
    cx, cz = FIELD_X + w / 2, FIELD_Z + d / 2
    e = EDGE_W
    parts = [("soil", block(cx, cz, w, d, BED_H)),
             (edge, block(cx, FIELD_Z - e / 2, w + 2 * e, e, EDGE_H)),
             (edge, block(cx, FIELD_Z + d + e / 2, w + 2 * e, e, EDGE_H)),
             (edge, block(FIELD_X - e / 2, cz, e, d, EDGE_H)),
             (edge, block(FIELD_X + w + e / 2, cz, e, d, EDGE_H))]
    parts += [("sun", block(FIELD_X + i * TILE_M, FIELD_Z - e / 2, TICK_W, e, TICK_H, y=EDGE_H))
              for i in range(TILES_X + 1)]
    parts += [("sun", block(FIELD_X - e / 2, FIELD_Z + j * TILE_M, e, TICK_W, TICK_H, y=EDGE_H))
              for j in range(1, TILES_Y + 1)]
    parts += [("rock", post(PAD_X, PAD_Z, PAD_R, PAD_R, PAD_H, sides=20)),
              ("sun", post(PAD_X, PAD_Z, PLATE_R, PLATE_R, PLATE_H, sides=16)),
              ("sun", post(FIELD_X, FIELD_Z, STAKE_R, STAKE_R, STAKE_H, sides=8)),
              ("sun", ball(FIELD_X, FIELD_Z, STAKE_H, 0.06, detail=1))]
    return parts


PAD_TOP = at(PAD_X, PAD_Z, PLATE_H)
FIELD_ORIGIN = at(FIELD_X, FIELD_Z, 0.0)


# ---- props the islands share ---------------------------------------------------------------

def house(x: float, z: float, w: float, d: float, h: float, rise: float, wall: str = "skyHorizon",
          top: str = "accent", ridge: str = "x", door: str | None = "soil", y: float = 0.0,
          overhang: float = 0.15) -> list:
    """Walls ``w`` x ``d`` x ``h`` under a gable roof rising ``rise``, with a door in the south wall."""
    parts = [(wall, block(x, z, w, d, h, y=y)), (top, roof(x, z, w, d, rise, y + h, ridge=ridge, overhang=overhang))]
    if door:
        parts.append((door, block(x, z + d / 2 + 0.02, min(0.9, 0.4 * w), 0.06, min(1.3, 0.75 * h), y=y)))
    return parts


def tree(x: float, z: float, r: float = 0.9, crown: float = 2.4, trunk: float = 0.6, trunk_r: float = 0.16,
         leaf: str = "grass", wood: str = "soil") -> list:
    """A trunk ``trunk`` tall and a round crown ``crown`` tall and ``r`` wide above it."""
    return [(wood, post(x, z, trunk_r, trunk_r * 0.75, trunk + 0.3, sides=6)),
            (leaf, ball(x, z, trunk + crown / 2, r, up=crown / 2))]


def fence(a: float, b: float, line: float, h: float = 0.8, spacing: float = 1.4, colour: str = "wheat",
          axis: str = "x") -> list:
    """Posts about every ``spacing`` m and two rails from ``a`` to ``b``, along x at z = ``line``
    or along z at x = ``line``."""
    n = max(1, round(abs(b - a) / spacing))
    stops = [a + (b - a) * i / n for i in range(n + 1)]
    mid, span = (a + b) / 2, abs(b - a)
    if axis == "x":
        parts = [(colour, block(s, line, 0.1, 0.1, h)) for s in stops]
        return parts + [(colour, block(mid, line, span, 0.05, 0.07, y=k * h)) for k in (0.4, 0.8)]
    parts = [(colour, block(line, s, 0.1, 0.1, h)) for s in stops]
    return parts + [(colour, block(line, mid, 0.05, span, 0.07, y=k * h)) for k in (0.4, 0.8)]


def upright(mesh: Mesh, pivot) -> Mesh:
    """``mesh``, built standing up from the Blender point ``pivot``, tipped over to point south."""
    return spin(mesh, 90.0, "east", pivot)


def disc(x: float, z: float, y: float, r: float, t: float = 0.05, sides: int = 16) -> Mesh:
    """A disc facing south, centred on (x, y), from z to z + ``t``."""
    return upright(post(x, z, r, r, t, y=y, sides=sides), at(x, z, y))


def rotor(x: float, z: float, y: float, length: float, width: float, blades: int = 4, sail: str = "wheat",
          hub: str = "rock", turn: float = 45.0, thick: float = 0.05) -> list:
    """Windmill sails facing south round the hub at (x, y, z), in the vertical plane at z; they
    turn about play's z axis through the hub."""
    pivot = at(x, z, y)
    sails = [(sail, spin(block(x, z, width, thick, length - 0.12, y=y + 0.12), turn + i * 360.0 / blades,
                         "south", pivot)) for i in range(blades)]
    return sails + [(hub, upright(post(x, z - 0.12, 0.13, 0.13, 0.24, y=y, sides=8), at(x, z - 0.12, y)))]


def gear(x: float, z: float, y: float, r_out: float, r_in: float, teeth: int, t: float = 0.2) -> Mesh:
    """A spur gear facing south, centred on (x, y), from z to z + ``t``."""
    n = teeth * 4
    a = 2 * np.pi * (np.arange(n) + 0.5) / n
    r = np.tile([r_in, r_out, r_out, r_in], teeth)
    c = at(x, z, y)
    ring = np.stack([c[0] + r * np.cos(a), c[1] + r * np.sin(a), np.full(n, c[2])], axis=1)
    return upright(loft([ring, ring + [0, 0, t]]), c)


def tuft(x: float, z: float, r: float = 0.4, h: float = 0.15) -> Mesh:
    """A low mound sitting on the ground: a grass tuft, a shrub or a sack."""
    return ball(x, z, h * 0.6, r, up=h)


# ---- assembling nodes ----------------------------------------------------------------------

@dataclass
class _Node:
    origin: np.ndarray
    parent: str | None
    parts: dict = field(default_factory=dict)       # palette key (None: a collider) -> [Mesh]


def _xyz(v) -> tuple:
    return tuple(float(c) for c in v)


class Builder:
    """Collects meshes per node and palette colour, then makes one Blender object per node under
    an empty root, with one material slot (one glTF primitive) per colour."""

    def __init__(self, pal: Palette, root: str) -> None:
        self.pal = pal
        self.root = root
        self.nodes: dict = {}
        self.empties: list = []

    def node(self, name: str, origin=(0.0, 0.0, 0.0), parent: str | None = None) -> str:
        """Declare a mesh node whose origin is the Blender point ``origin`` in the root's frame;
        a ``parent`` node must be declared first."""
        if name in self.nodes:
            raise ValueError(f"kit: node {name!r} declared twice")
        if parent is not None and parent not in self.nodes:
            raise ValueError(f"kit: node {name!r} hangs from {parent!r}, which is not declared yet")
        self.nodes[name] = _Node(np.asarray(origin, dtype=float), parent)
        return name

    def add(self, node: str, key: str, *meshes: Mesh, local: bool = False) -> None:
        """Add ``meshes`` in palette colour ``key`` to ``node``: given in the root's frame, or in the
        node's own if ``local``."""
        if key not in ROUGHNESS:
            raise ValueError(f"kit: {key!r} is not a plan palette colour ({sorted(ROUGHNESS)})")
        target = self.nodes[node]
        shift = 0.0 if local else -target.origin
        target.parts.setdefault(key, []).extend(m.moved(shift) for m in meshes)

    def extend(self, node: str, parts: list, local: bool = False) -> None:
        for key, mesh in parts:
            self.add(node, key, mesh, local=local)

    def collider(self, name: str, mesh: Mesh) -> None:
        """A COL_ picking proxy under the root: one mesh with no material, which play never renders."""
        self.node(name)
        self.nodes[name].parts[None] = [mesh]

    def socket(self, name: str, location, parent: str | None = None, local: bool = False,
               extras: dict | None = None) -> None:
        """An empty at the Blender point ``location`` (in the root's frame, or ``parent``'s if ``local``)."""
        self.empties.append((name, np.asarray(location, dtype=float), parent, local, dict(extras or {})))

    def make(self) -> bpy.types.Object:
        scene = bpy.context.scene.collection
        root = bpy.data.objects.new(self.root, None)
        scene.objects.link(root)
        made = {self.root: root}
        mats: dict = {}
        for name, node in self.nodes.items():
            obj = bpy.data.objects.new(name, self._mesh(name, node, mats))
            scene.objects.link(obj)
            obj.parent = made[node.parent or self.root]
            obj.location = _xyz(node.origin - (self.nodes[node.parent].origin if node.parent else 0.0))
            made[name] = obj
        for name, location, parent_name, local, extras in self.empties:
            obj = bpy.data.objects.new(name, None)
            obj.empty_display_type = "ARROWS"
            obj.empty_display_size = 0.3
            scene.objects.link(obj)
            obj.parent = made[parent_name or self.root]
            offset = 0.0 if local or parent_name is None else self.nodes[parent_name].origin
            obj.location = _xyz(location - offset)
            for key, value in extras.items():
                obj[key] = value
        return root

    def _mesh(self, name: str, node: _Node, mats: dict) -> bpy.types.Mesh:
        keys = sorted(node.parts, key=lambda k: (k is None, k or ""))
        if None in node.parts and len(keys) > 1:
            raise ValueError(f"kit: {name!r} mixes a collider mesh with coloured parts")
        verts, faces, slots = [], [], []
        count = 0
        for slot, key in enumerate(keys):
            for m in node.parts[key]:
                verts.append(m.verts)
                faces += [tuple(i + count for i in f) for f in m.faces]
                slots += [slot] * len(m.faces)
                count += len(m.verts)
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(np.concatenate(verts).tolist(), [], faces)
        for key in keys:
            if key is None:
                continue
            if key not in mats:
                mats[key] = materials.standard(material_name(key), self.pal[f"plan.{key}"],
                                               roughness=ROUGHNESS[key], metallic=METALLIC.get(key, 0.0))
            mesh.materials.append(mats[key])
        mesh.polygons.foreach_set("material_index", slots)
        mesh.validate()
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(mesh)
        bm.free()
        mesh.shade_flat()
        mesh.update()
        return mesh


def island(pal: Palette, name: str, ground: str, side: str = "soil", seed: int = 0,
           edge: str = "wheat") -> Builder:
    """A Builder holding the shared template for island ``name`` (PascalCase): plateau, keel, roots,
    field socket, pad and stake in GEO_<name>_Static, and the SOCK_<name>_Field and _Pad empties."""
    b = Builder(pal, f"RIG_{name}")
    static = b.node(f"GEO_{name}_Static")
    b.extend(static, plateau(ground, side) + keel(seed) + roots(seed) + field_parts(edge))
    b.socket(f"SOCK_{name}_Field", FIELD_ORIGIN, extras=FIELD_EXTRAS)
    b.socket(f"SOCK_{name}_Pad", PAD_TOP)
    return b


def proxy_base(ground: str, side: str = "soil", seed: int = 0) -> list:
    """The map proxy's share of the template: slab, a coarser keel and the field bed."""
    w, d = TILES_X * TILE_M, TILES_Y * TILE_M
    return plateau(ground, side) + keel(seed, points=10, rings=3) + [
        ("soil", block(FIELD_X + w / 2, FIELD_Z + d / 2, w, d, BED_H))]


def load_module(path: Path, name: str):
    """Import the script at ``path`` (island folders are named with hyphens, so not as packages)."""
    spec = importlib.util.spec_from_file_location(name, path)
    if spec is None or spec.loader is None:
        raise ImportError(f"kit: cannot load {path}")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def island_module(island_id: str):
    """art/islands/<island_id>/kit.py."""
    return load_module(ISLANDS / island_id / "kit.py", "island_" + island_id.replace("-", "_"))
