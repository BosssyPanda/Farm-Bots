"""Bossy's game-ready meshes: the review shapes rebuilt inside the V2 budget (AGENTS.md 6.5).

Curved parts start from the review build's dense signed-distance meshes, are
collapse-decimated (quadric error) to a triangle target, every vertex is
snapped back onto the exact surface and faces the decimation folded over are
collapsed away (or, where a rim thinner than the triangles pins them, slid
straight). Flat and
parametric parts (lids, eyes, straps, clipboard, rotor blur discs, the hat's
brim) are built directly at game resolution. No materials here: game.py assigns the atlas.
"""
import math
import time

import bmesh
import bpy
import numpy as np
from mathutils import Vector

from lib import meshing, sdf

from . import anatomy as A
from . import kit as K
from .body import BodyShape
from .face import BROW_BOUNDS, BROW_VOXEL, Face, eye_rotation
from .kit import Kit

TRIANGLES = {"body": 6600, "brows": 120, "crown": 540, "notch": 500, "vest": 1000, "pack": 800, "rotor_arm": 80, "rotor": 60}
BODY_BOUNDS = ((-0.53, -0.32, -0.012), (0.53, 0.32, 1.25))   # x range symmetric: the grid mirrors exactly
BODY_VOXEL = 0.005
EYE_SEGMENTS, EYE_RINGS = 16, 8
LED_SEGMENTS, LED_RINGS = 8, 5
STRAP_SIDES = (1, 2, 3)        # the base face lies on the vest and is never seen
COHERENT = 0.7                 # |mean of corner normals| above this: the face lies on a smooth patch
REPAIR_ROUNDS = 6
RING_SEGMENTS = 48             # brim ring: corners around the outline, evenly spaced along it (672 triangles)
RING_SUPPORT = 0.003           # m: support loops this far in from where the edge's round begins
RING_HIDDEN = 0.006            # m: the ring's inner loops lie this deep inside the crown
HAT_SHARP_DEG = 60.0           # hat creases sharper than this stay sharp (ring's hidden corners, ear notches)
OUTLINE_SAMPLES = 720
BISECTIONS = 40
NOTCH_SLAB = 0.020             # m: the notch cutter spans this far above and below the brim's mid-plane
NOTCH_VOXEL = 0.003


def triangles(obj: bpy.types.Object) -> int:
    me = obj.data
    me.calc_loop_triangles()
    return len(me.loop_triangles)


def reduce(obj: bpy.types.Object, f, target: int) -> bpy.types.Object:
    """Collapse-decimate ``obj`` to about ``target`` triangles, snap it onto f's
    zero set, then collapse away (or slide straight) every face the decimation folded over.

    Not in Decimate's symmetric mode: it folds faces over on the mirror plane
    (8 on the body and 21 on the hat, measured 2026-12-07; plain collapse
    gave 0 and 5). The normal map carries the exact surface, so an uneven
    triangle layout does not show in the shading. The repair cost a few
    triangles on the 2026-12-07 build (hat 800 -> 786, vest 1000 -> 970).
    """
    before = triangles(obj)
    mod = obj.modifiers.new("Decimate", "DECIMATE")
    mod.decimate_type = "COLLAPSE"
    mod.ratio = min(1.0, target / before)
    # keep its triangles: a quad it joins back can come out concave in UV, and the
    # two triangles it ships as then overlap there (hat face 605, 2026-12-07)
    mod.use_collapse_triangulate = True
    meshing.apply_modifiers(obj)
    me = obj.data
    snap(me, f)
    repaired = 0
    for _ in range(REPAIR_ROUNDS):
        bad = folds(me, f)
        if not len(bad):
            break
        repaired += len(bad)
        if not collapse_shortest(me, bad):     # every fold left is pinned by a rim thinner than its triangles
            relax(me, bad)
        snap(me, f)
    left, broken = len(folds(me, f)), bad_edges(me)
    if left or broken:
        raise ValueError(f"lowpoly: {obj.name}: {left} folded faces and {broken} loose or shared edges "
                         f"after {REPAIR_ROUNDS} repair rounds")
    meshing.shade_smooth(me)
    print(f"lowpoly: {obj.name}: {before} -> {triangles(obj)} triangles ({repaired} folded faces repaired)")
    return obj


def snap(me: bpy.types.Mesh, f) -> None:
    meshing.set_vertices(me, sdf.project(f, meshing.vertices(me), iters=4))


def folds(me: bpy.types.Mesh, f) -> np.ndarray:
    """Faces turned over against a smooth patch of the surface.

    A face is judged against the mean of f's unit normals at its corners,
    and only where those agree (|mean| > COHERENT). Across a rim thinner
    than the face (hat brim, rotor blade, the vest's buried edge) no
    direction is right, so those faces are not judged. Nor are faces with
    every corner on an open rim: the only open rim is the vest's, cut where
    the shell enters the body, so they are buried (2 on the 2026-12-07 hem
    could not be repaired without moving the rim).
    """
    polygons = meshing.mesh_polygons(me)
    vn = sdf.normals(f, meshing.vertices(me))
    mean = np.array([vn[p].mean(axis=0) for p in polygons])
    n = np.empty(len(me.polygons) * 3, dtype=np.float32)
    me.polygons.foreach_get("normal", n)
    turned = np.einsum("ij,ij->i", n.reshape(-1, 3), mean) < 0.0
    rim = rim_vertices(me)
    buried = np.array([rim[p].all() for p in polygons], dtype=bool)
    return np.flatnonzero(turned & (np.linalg.norm(mean, axis=1) > COHERENT) & ~buried)


def rim_vertices(me: bpy.types.Mesh) -> np.ndarray:
    """Per vertex: does it lie on an open rim (an edge with one face)?"""
    loop_edges = np.empty(len(me.loops), dtype=np.int64)
    me.loops.foreach_get("edge_index", loop_edges)
    ends = np.empty(len(me.edges) * 2, dtype=np.int64)
    me.edges.foreach_get("vertices", ends)
    rim = np.zeros(len(me.vertices), dtype=bool)
    rim[ends.reshape(-1, 2)[np.bincount(loop_edges, minlength=len(me.edges)) == 1].ravel()] = True
    return rim


def collapse_shortest(me: bpy.types.Mesh, faces: np.ndarray) -> int:
    """Collapse each listed face's shortest edge that keeps the surface a manifold;
    return how many edges were collapsed.

    One edge at a time, each judged on the mesh as it stands: bmesh.ops.collapse
    merges every connected group of the edges it is given into one vertex, so
    folds lying side by side (the hat's beaded brim, 2026-12-07) would pinch a
    whole chain into a point. A face with no such edge waits for the next round.
    """
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.faces.ensure_lookup_table()
    collapsed = 0
    for face in [bm.faces[int(i)] for i in faces]:
        if not face.is_valid:          # an earlier collapse this round took it away
            continue
        edge = next((e for e in sorted(face.edges, key=lambda e: e.calc_length()) if keeps_manifold(e)), None)
        if edge is not None:
            bmesh.ops.collapse(bm, edges=[edge], uvs=False)
            collapsed += 1
    bmesh.ops.delete(bm, geom=[e for e in bm.edges if e.is_wire], context="EDGES")
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    bm.to_mesh(me)
    bm.free()
    me.update()
    return collapsed


def relax(me: bpy.types.Mesh, faces: np.ndarray) -> None:
    """Move each corner of ``faces`` to the middle of its neighbors; the next snap
    puts it back on the surface, so the face slides straight without new topology.

    For folds no collapse can reach: on 2026-12-07 one hat face beside a 16-edge
    fan on the beaded brim had no edge passing the link condition, and one
    slide cleared it.
    """
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.faces.ensure_lookup_table()
    corners = {v for i in faces for v in bm.faces[int(i)].verts if not v.is_boundary}   # rims keep their points
    middle = {v: sum((e.other_vert(v).co for e in v.link_edges), Vector()) / len(v.link_edges) for v in corners}
    for v, co in middle.items():
        v.co = co
    bm.to_mesh(me)
    bm.free()
    me.update()


def keeps_manifold(edge: bmesh.types.BMEdge) -> bool:
    """The link condition: the edge's ends share no neighbor but the far corners of
    its triangles. An inner edge that touches an open rim is never collapsed, so
    rims (the vest's buried edge) keep their points."""
    u, v = edge.verts
    if (u.is_boundary or v.is_boundary) and not edge.is_boundary:
        return False
    shared = {e.other_vert(u) for e in u.link_edges} & {e.other_vert(v) for e in v.link_edges}
    apexes = {w for f in edge.link_faces if len(f.verts) == 3 for w in f.verts if w != u and w != v}
    return shared == apexes


def bad_edges(me: bpy.types.Mesh) -> int:
    """Edges with no face or with more than two."""
    bm = bmesh.new()
    bm.from_mesh(me)
    n = sum(1 for e in bm.edges if e.is_wire or len(e.link_faces) > 2)
    bm.free()
    return n


def along(origin: np.ndarray, dirs: np.ndarray, r: np.ndarray, z: float) -> np.ndarray:
    """Points ``r`` from ``origin`` along plan directions ``dirs``, at height z."""
    return np.column_stack([origin[0] + r * dirs[:, 0], origin[1] + r * dirs[:, 1], np.full(len(dirs), z)])


def crossing(f, origin: np.ndarray, dirs: np.ndarray, z: float, lo: float, hi: float) -> np.ndarray:
    """Per plan direction, how far from ``origin`` (at height z) f turns from inside to outside."""
    lo, hi = np.full(len(dirs), lo), np.full(len(dirs), hi)
    for _ in range(BISECTIONS):
        mid = 0.5 * (lo + hi)
        inside = f(along(origin, dirs, mid, z)) < 0.0
        lo, hi = np.where(inside, mid, lo), np.where(inside, hi, mid)
    return 0.5 * (lo + hi)


def brim_ring(name: str, spec: dict, crown) -> bpy.types.Mesh:
    """The brim as a closed ring of quads on the plate (kit.brim_plate). Around the
    outline, loops at: the inside (hidden in the crown), a support loop, where the
    edge's round begins, its apex, and the same underneath; a wall inside the crown
    closes it. ``crown`` is the crown without its ear holes.

    Built, not decimated: the round is 8 mm across, a third of a decimated
    triangle, so decimation left the rim saw-toothed, 2-3 mm teeth at the
    title close-up (2026-12-07). Raises if a corner turns over.
    """
    plate, outline = K.brim_plate(spec), K.brim_outline(spec)
    (cx, cy, z), _ = spec["brim"]
    center = np.array([cx, cy])
    th = np.linspace(0.0, 2.0 * math.pi, OUTLINE_SAMPLES, endpoint=False)
    dirs = np.column_stack([np.cos(th), np.sin(th)])
    fine = along(center, dirs, crossing(outline, center, dirs, z, 0.02, 0.40), z)
    walked = np.concatenate([[0.0], np.cumsum(np.linalg.norm(np.roll(fine, -1, axis=0) - fine, axis=1))])
    th = np.interp(np.linspace(0.0, walked[-1], RING_SEGMENTS, endpoint=False), walked,
                   np.append(th, 2.0 * math.pi))              # the visor's long front gets its share
    dirs = np.column_stack([np.cos(th), np.sin(th)])
    apex = along(center, dirs, crossing(outline, center, dirs, z, 0.02, 0.40), z)
    out = sdf.normals(outline, apex)                          # outward, in plan
    up = np.array([0.0, 0.0, K.BRIM_HALF])
    start = apex - K.BRIM_HALF * out                          # the round begins above and below here
    support = start - RING_SUPPORT * out
    inner = along(center, dirs, crossing(crown, center, dirs, z + K.BRIM_HALF, 0.0, 0.40) - RING_HIDDEN, z)
    loops = [inner + up, support + up, start + up, apex, start - up, support - up, inner - up]
    V = sdf.project(plate, np.stack(loops, axis=1).reshape(-1, 3), iters=4)

    rows = len(loops)
    k, r = np.arange(RING_SEGMENTS)[:, None], np.arange(rows)[None, :]
    k2, r2 = (k + 1) % RING_SEGMENTS, (r + 1) % rows
    quads = np.stack([k * rows + r, k * rows + r2, k2 * rows + r2, k2 * rows + r], axis=-1).reshape(-1, 4)
    me = meshing.to_mesh(name, V, quads)          # outward: loops run up the plan radius, corners counterclockwise
    turned, broken = len(folds(me, plate)), bad_edges(me)
    if turned or broken:
        raise ValueError(f"lowpoly: brim ring has {turned} faces turned over and {broken} loose or shared edges")
    return me


def notch(ring: bpy.types.Object, cutter, bounds: tuple) -> None:
    """Cut the ear notches out of ``ring`` with an exact boolean, the cutter
    decimated from ``cutter``'s zero set: the ring keeps its own edge loops and
    the notch walls follow the ears' clearance (kit.EAR_HOLE_GAP)."""
    cut = meshing.new_object("FX_Bossy_Notch", meshing.sdf_mesh("FX_Bossy_Notch", cutter, *bounds, NOTCH_VOXEL))
    reduce(cut, cutter, TRIANGLES["notch"])
    mod = ring.modifiers.new("Notch", "BOOLEAN")
    mod.operation = "DIFFERENCE"
    mod.solver = "EXACT"
    mod.object = cut
    meshing.apply_modifiers(ring)
    discard(cut)


def discard(obj: bpy.types.Object) -> None:
    """Remove a scratch object and its mesh, then resync the view layer: until it
    updates it lists the object as None, and selection loops fail on it."""
    me = obj.data
    bpy.data.objects.remove(obj)
    bpy.data.meshes.remove(me)
    bpy.context.view_layer.update()


def triangulate(me: bpy.types.Mesh) -> None:
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.triangulate(bm, faces=bm.faces[:], quad_method="BEAUTY", ngon_method="BEAUTY")
    bm.to_mesh(me)
    bm.free()
    me.update()


def eye_mesh(name: str, radius: float, segments: int, rings: int) -> bpy.types.Mesh:
    """Sphere whose poles lie on the local -Y (front) and +Y axis, with a one-island UV map.

    UVs are an azimuthal projection around the front pole (uv = 0.5 + 0.5 *
    angle_from_front / 180 deg * (cos, sin)): the iris and pupil land as
    concentric discs at the island's center and nothing has a seam.
    """
    theta = np.linspace(0.0, math.pi, rings + 1)
    phi = np.linspace(0.0, 2.0 * math.pi, segments, endpoint=False)

    def point(t, p):
        return radius * np.array([math.sin(t) * math.cos(p), -math.cos(t), math.sin(t) * math.sin(p)])

    verts, angles = [point(0.0, 0.0)], [(0.0, 0.0)]
    for t in theta[1:-1]:
        for p in phi:
            verts.append(point(t, p))
            angles.append((t, p))
    back = len(verts)
    verts.append(point(math.pi, 0.0))
    angles.append((math.pi, 0.0))
    verts = np.array(verts)

    def ring(k, j):
        return 1 + (k - 1) * segments + j % segments

    polys = [(0, ring(1, j), ring(1, j + 1)) for j in range(segments)]
    polys += [(ring(k, j), ring(k + 1, j), ring(k + 1, j + 1), ring(k, j + 1))
              for k in range(1, rings - 1) for j in range(segments)]
    polys += [(ring(rings - 1, j), back, ring(rings - 1, j + 1)) for j in range(segments)]

    oriented, uvs = [], []
    for poly in polys:
        p = verts[list(poly)]
        if np.cross(p[1] - p[0], p[2] - p[0]) @ p.mean(axis=0) < 0.0:
            poly = poly[::-1]
        oriented.append(poly)
        ring_phi = [angles[i][1] for i in poly if 0 < i < back]
        mid = math.atan2(sum(map(math.sin, ring_phi)), sum(map(math.cos, ring_phi)))
        for i in poly:
            t, p = angles[i]
            if i == back:
                p = mid
            r = 0.5 * t / math.pi
            uvs.append((0.5 + r * math.cos(p), 0.5 + r * math.sin(p)))
    me = meshing.polygons_mesh(name, verts, oriented, np.array(uvs))
    meshing.shade_smooth(me)
    return me


def hat_bounds(style: str = K.HAT_STYLE) -> tuple:
    (_, cy, cz), (rx, ry, rz) = K.HAT[style]["dome"]
    lo = (-rx - 0.04, cy - ry - 0.10, K.HAT[style]["base_z"] - 0.03)
    hi = (rx + 0.04, cy + ry + 0.04, cz + rz + 0.03)
    return lo, hi


def notch_bounds(style: str = K.HAT_STYLE) -> tuple:
    """A box around both ears' clearance within the notch slab, with room to close it."""
    z = K.HAT[style]["brim"][0][2]
    pad = NOTCH_SLAB + 3.0 * NOTCH_VOXEL
    return (-0.32, -0.12, z - pad), (0.32, 0.26, z + pad)


def pack_bounds(kit: Kit) -> tuple:
    c, hub = kit.pack_center, kit.hub
    lo = (-0.19, c[1] - 0.13, c[2] - K.PACK_HALF[2] - 0.05)
    hi = (0.19, c[1] + 0.13, hub[2] + K.HUB_HALF + 0.03)
    return lo, hi


def arm_bounds(kit: Kit, motor: np.ndarray) -> tuple:
    return np.minimum(kit.hub, motor) - 0.05, np.maximum(kit.hub, motor) + 0.05


def recenter(obj: bpy.types.Object, origin: np.ndarray) -> None:
    """Move ``obj``'s origin to ``origin`` without moving its surface."""
    me = obj.data
    meshing.set_vertices(me, meshing.vertices(me) - origin)
    obj.location = tuple(origin)


class LowPoly:
    def __init__(self, shape: BodyShape, face: Face, kit: Kit) -> None:
        self.shape, self.face, self.kit = shape, face, kit

    def build(self) -> dict:
        """Every game part as its own object (the face and clipboard pieces are joined later)."""
        t = time.time()
        parts = {"body": self.body(), "lids": self.lids(), "brows": self.brows(), "hat": self.hat(),
                 "vest": self.vest(), "straps": self.straps(), "pack": self.pack(), "led": self.led()}
        parts.update(self.eyes())
        parts.update(self.rotors())
        parts.update(self.clipboard())
        print(f"lowpoly: {len(parts)} parts in {time.time() - t:.1f} s")
        return parts

    # ------------------------------------------------------------ fur
    def body(self) -> bpy.types.Object:
        f = self.shape.body_closed
        obj = meshing.new_object("GEO_Bossy_Body", meshing.sdf_mesh("GEO_Bossy_Body", f, *BODY_BOUNDS, BODY_VOXEL))
        return reduce(obj, f, TRIANGLES["body"])

    def lids(self) -> bpy.types.Object:
        v, q = self.face.lids_world()
        me = meshing.to_mesh("GEO_Bossy_Lids", v, q)
        meshing.shade_smooth(me)
        return meshing.new_object("GEO_Bossy_Lids", me)

    def brows(self) -> bpy.types.Object:
        f = self.face.brow_sdf()
        obj = meshing.new_object("GEO_Bossy_Brows", meshing.sdf_mesh("GEO_Bossy_Brows", f, *BROW_BOUNDS, BROW_VOXEL))
        return reduce(obj, f, TRIANGLES["brows"])

    def eyes(self) -> dict:
        out = {}
        for side, (center, forward) in self.face.eyes.items():
            name = f"GEO_Bossy_Eye.{side}"
            obj = meshing.new_object(name, eye_mesh(name, A.EYE_RADIUS, EYE_SEGMENTS, EYE_RINGS))
            obj.location = tuple(center)
            obj.rotation_mode = "QUATERNION"
            obj.rotation_quaternion = eye_rotation(forward)
            out[f"eye.{side}"] = obj
        return out

    # ------------------------------------------------------------ kit
    def hat(self) -> bpy.types.Object:
        """The crown decimated from its SDF and the brim built as a ring, its ear
        notches cut by an exact boolean; one triangulated mesh."""
        style = K.HAT_STYLE
        spec = K.HAT[style]
        f = self.kit.crown_sdf(style)
        obj = meshing.new_object("GEO_Bossy_Hat", meshing.sdf_mesh("GEO_Bossy_Hat", f, *hat_bounds(), K.HAT_VOXEL))
        reduce(obj, f, TRIANGLES["crown"])
        ring = meshing.new_object("GEO_Bossy_Brim", brim_ring("GEO_Bossy_Brim", spec, self.kit.crown_shell(style)))
        if spec["ear_holes"]:
            z, ears = spec["brim"][0][2], self.shape.ears
            notch(ring, lambda P: np.maximum(ears(P) - K.EAR_HOLE_GAP, np.abs(P[:, 2] - z) - NOTCH_SLAB),
                  notch_bounds(style))
        triangulate(ring.data)
        # ring and cutter each passed the fold test and the boolean is exact, so only
        # closure is checked here: judged against the exact notch, slivers the cut
        # leaves 0.4 mm inside it (the decimated cutter's chord) read as turned over
        broken = bad_edges(ring.data)
        if broken:
            raise ValueError(f"lowpoly: notched brim has {broken} loose or shared edges")
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        bm.from_mesh(ring.data)                  # a second from_mesh appends
        bm.to_mesh(obj.data)
        bm.free()
        discard(ring)
        meshing.shade_smooth(obj.data)
        obj.data.set_sharp_from_angle(angle=math.radians(HAT_SHARP_DEG))
        print(f"lowpoly: GEO_Bossy_Hat: crown and notched brim ring, {triangles(obj)} triangles")
        return obj

    def vest(self) -> bpy.types.Object:
        f = self.kit.vest_sdf()
        me = meshing.sdf_mesh("GEO_Bossy_Vest", f, *K.VEST_BOUNDS, K.VEST_VOXEL)
        meshing.keep_faces(me, self.shape.body(meshing.face_centers(me)) > -0.0015)
        return reduce(meshing.new_object("GEO_Bossy_Vest", me), f, TRIANGLES["vest"])

    def straps(self) -> bpy.types.Object:
        pts, nrm = self.kit.strap_path()
        flip = np.array([-1.0, 1.0, 1.0])
        v_l, q_l = K.ribbon(pts, nrm, K.STRAP_WIDTH, K.STRAP_THICKNESS, sides=STRAP_SIDES)
        v_r, q_r = K.ribbon(pts * flip, nrm * flip, K.STRAP_WIDTH, K.STRAP_THICKNESS, sides=STRAP_SIDES)
        me = meshing.to_mesh("GEO_Bossy_Straps", np.vstack([v_l, v_r]), np.vstack([q_l, q_r + len(v_l)]))
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(K.STRAP_SHARP_DEG))
        return meshing.new_object("GEO_Bossy_Straps", me)

    def pack(self) -> bpy.types.Object:
        f = self.kit.pack_sdf()
        me = meshing.sdf_mesh("GEO_Bossy_Pack", f, *pack_bounds(self.kit), K.PACK_VOXEL)
        return reduce(meshing.new_object("GEO_Bossy_Pack", me), f, TRIANGLES["pack"])

    def led(self) -> bpy.types.Object:
        obj = meshing.new_object("GEO_Bossy_LED", eye_mesh("GEO_Bossy_LED", K.LED_RADIUS, LED_SEGMENTS, LED_RINGS))
        obj.location = tuple(self.kit.pack_point((0.0, K.PACK_HALF[1] + 2.0 * K.PANEL_HALF[1], 0.075)))
        return obj

    def rotors(self) -> dict:
        """Per motor: rotor arm, rotor (origin on its spin axis) and blur disc (same origin)."""
        out = {}
        span = np.array([K.ROTOR_RADIUS + 0.02, K.ROTOR_RADIUS + 0.02, 0.03])
        for name, motor in self.kit.motor_points().items():
            f_arm = self.kit.arm_sdf(motor)
            arm_name = f"GEO_Bossy_RotorArm.{name}"
            arm = meshing.new_object(arm_name, meshing.sdf_mesh(arm_name, f_arm, *arm_bounds(self.kit, motor),
                                                                K.PACK_VOXEL))
            out[f"rotor_arm.{name}"] = reduce(arm, f_arm, TRIANGLES["rotor_arm"])

            c = motor + np.array([0.0, 0.0, K.ROTOR_LIFT])
            f_rotor = Kit.rotor_sdf(motor, K.ROTOR_SPIN[name])
            rotor_name = f"GEO_Bossy_Rotor.{name}"
            rotor = meshing.new_object(rotor_name, meshing.sdf_mesh(rotor_name, f_rotor, c - span, c + span,
                                                                    K.ROTOR_VOXEL))
            reduce(rotor, f_rotor, TRIANGLES["rotor"])
            recenter(rotor, c)
            out[f"rotor.{name}"] = rotor

            blur_name = f"FX_Bossy_Blur.{name}"
            blur = meshing.new_object(blur_name, K.disc(blur_name, np.array([0.0, 0.0, 0.002]),
                                                        K.BLUR_RADIUS, K.BLUR_SEGMENTS))
            blur.location = tuple(c)
            blur.hide_render = True
            out[f"blur.{name}"] = blur
        return out

    def clipboard(self) -> dict:
        center, rot = self.kit.board_frame()
        board = meshing.new_object("GEO_Bossy_Board", meshing.box("GEO_Bossy_Board", center, K.BOARD_HALF, rot))
        clip_local = np.array([K.BOARD_HALF[0] + K.CLIP_HALF[0], 0.0, K.BOARD_HALF[2] - 0.016])
        clip = meshing.new_object("GEO_Bossy_Clip", meshing.box("GEO_Bossy_Clip", center + rot @ clip_local,
                                                                 K.CLIP_HALF, rot))
        w, h = K.PAPER_HALF
        x = K.BOARD_HALF[0] + K.PAPER_LIFT
        local = np.array([[x, -w, -h], [x, w, -h], [x, w, h], [x, -w, h]])
        paper = meshing.new_object("GEO_Bossy_Paper",
                                   meshing.to_mesh("GEO_Bossy_Paper", local @ rot.T + center, np.array([[0, 1, 2, 3]])))
        return {"board": board, "clip": clip, "paper": paper}
