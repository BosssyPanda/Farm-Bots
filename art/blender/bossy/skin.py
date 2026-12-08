"""Bossy's skin weights (AGENTS.md 6.5: 38 bones, at most 4 influences per vertex).

Body: Blender's bone heat over the body bones, then the jaw and ear bones
confined to their regions (heat spreads them over the head) and every vertex
cut to its 4 largest weights. The mouth decal copies the weights of the
nearest body point; the vest and straps those of the nearest point on the
torso side, never the arm hanging beside them. On all of them the arm bones
keep weight only on the arms and around the shoulders (bone heat also spreads
them over the belly beside a hanging arm), and under the vest the fur hangs
from the shoulder bone as the vest does. Lids, brows, hat, pack,
rotor arms and clipboard are rigid (one bone at 1.0). Eyes, LED, rotors and blur
discs are parented to bones, so code can turn and spin them.
"""
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from lib import meshing, uvmap
from lib.sdf import smoothstep

from . import anatomy as A
from . import kit as K
from . import rig
from .body import BodyShape
from .kit import Kit

MAX_INFLUENCES = 4
MIN_WEIGHT = 0.01
ROTOR_NAMES = ("FL", "FR", "BL", "BR")
NOT_BODY = ("DEF-root", "DEF-eye.L", "DEF-eye.R", "DEF-brow.L", "DEF-brow.R", "DEF-pack",
            *(f"DEF-rotor_arm.{n}" for n in ROTOR_NAMES))     # bones that never bend the body
JAW_Z = (0.884, 0.870)          # jaw weight fades in below the mouth line (z 0.884-0.889) ...
JAW_Y = (-0.030, -0.070)        # ... and toward the front of the chin
EAR_REACH = (0.014, 0.003)      # ear weight fades in within this distance of the ear shape
RIGID = {"lids": "DEF-head", "hat": "DEF-head", "pack": "DEF-pack",
         "board": "DEF-hand.L", "clip": "DEF-hand.L", "paper": "DEF-hand.L",
         **{f"rotor_arm.{n}": f"DEF-rotor_arm.{n}" for n in ROTOR_NAMES}}
FROM_BODY = ("mouth", "vest", "straps")
GARMENTS = ("vest", "straps")   # copy from the torso side only (see transfer)
ARM_CHAIN = ("upper_arm", "forearm", "hand", "fingers")
ARM_OWN = (-0.010, 0.020)       # m: arm weight fades in as a point lies this much nearer the arm than the rest
SHOULDER_FREE = (0.08, 0.20)    # m from the shoulder joint: inside, arm weight stays whole (the SDF blends there)
GIRDLE_FADE = 0.030             # m: under the vest, arm weight goes over to the shoulder bone this far in from its edge
BONE_PARENT = {"GEO_Bossy_Eye.L": "DEF-eye.L", "GEO_Bossy_Eye.R": "DEF-eye.R", "GEO_Bossy_LED": "DEF-pack",
               **{f"GEO_Bossy_Rotor.{n}": f"DEF-rotor_arm.{n}" for n in ROTOR_NAMES},
               **{f"FX_Bossy_Blur.{n}": f"DEF-rotor_arm.{n}" for n in ROTOR_NAMES}}


def armature(shape: BodyShape, kit: Kit) -> bpy.types.Object:
    arm = rig.build_armature(shape, kit, name="RIG_Bossy")
    if arm.name != "RIG_Bossy" or len(arm.data.bones) != rig.BONE_COUNT:
        raise ValueError(f"skin: armature {arm.name!r} has {len(arm.data.bones)} bones, "
                         f"the plan says RIG_Bossy with {rig.BONE_COUNT}")
    return arm


def bone_names(arm: bpy.types.Object) -> list:
    return [b.name for b in arm.data.bones]


# ----------------------------------------------------------- weight arrays

def read_weights(obj: bpy.types.Object, names: list) -> np.ndarray:
    W = np.zeros((len(obj.data.vertices), len(names)))
    column = {obj.vertex_groups[n].index: k for k, n in enumerate(names) if n in obj.vertex_groups}
    for v in obj.data.vertices:
        for g in v.groups:
            k = column.get(g.group)
            if k is not None:
                W[v.index, k] = g.weight
    return W


def write_weights(obj: bpy.types.Object, names: list, W: np.ndarray) -> None:
    for vg in list(obj.vertex_groups):
        obj.vertex_groups.remove(vg)
    groups = {k: obj.vertex_groups.new(name=names[k]) for k in np.flatnonzero(W.any(axis=0))}
    for i, row in enumerate(W):
        for k in np.flatnonzero(row):
            groups[k].add([i], float(row[k]), "REPLACE")


def limit(W: np.ndarray) -> np.ndarray:
    """Keep each vertex's MAX_INFLUENCES largest weights, drop slivers, renormalize."""
    W = W.copy()
    if W.shape[1] > MAX_INFLUENCES:
        np.put_along_axis(W, np.argsort(W, axis=1)[:, :-MAX_INFLUENCES], 0.0, axis=1)
    W[W < MIN_WEIGHT] = 0.0
    total = W.sum(axis=1, keepdims=True)
    if (total == 0.0).any():
        raise ValueError(f"skin: {int((total == 0.0).sum())} vertices have no weight left")
    return W / total


def move(W: np.ndarray, src: int, dst: int, keep: np.ndarray) -> None:
    """Hand the part of column ``src`` outside ``keep`` (0..1 per vertex) to column ``dst``."""
    moved = W[:, src] * (1.0 - keep)
    W[:, src] -= moved
    W[:, dst] += moved


# ------------------------------------------------------------------- body

def heat(body: bpy.types.Object, arm: bpy.types.Object) -> None:
    """Bone heat over the body bones only (the others are made non-deforming meanwhile)."""
    bones = arm.data.bones
    saved = {b.name: b.use_deform for b in bones}
    for name in NOT_BODY:
        bones[name].use_deform = False
    uvmap.select_only([body, arm], arm)
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")
    for name, flag in saved.items():
        bones[name].use_deform = flag
    uvmap.select_only([], None)


def skin_body(body: bpy.types.Object, arm: bpy.types.Object, shape: BodyShape) -> np.ndarray:
    names = bone_names(arm)
    heat(body, arm)
    W = read_weights(body, names)
    empty = [n for n in names if n not in NOT_BODY and not W[:, names.index(n)].any()]
    if empty:
        raise ValueError(f"skin: bone heat gave these body bones no weight: {empty}")
    P = meshing.vertices(body.data)
    head = names.index("DEF-head")
    move(W, names.index("DEF-jaw"), head,
         smoothstep(JAW_Z[0], JAW_Z[1], P[:, 2]) * smoothstep(JAW_Y[0], JAW_Y[1], P[:, 1]))
    ear = smoothstep(EAR_REACH[0], EAR_REACH[1], shape.ears(P))
    move(W, names.index("DEF-ear.L"), head, ear * (P[:, 0] > 0.0))
    move(W, names.index("DEF-ear.R"), head, ear * (P[:, 0] < 0.0))
    confine_arms(W, names, shape, P)
    hang_from_girdle(W, names, shape, P)
    W = limit(W)
    write_weights(body, names, W)
    return W


def confine_arms(W: np.ndarray, names: list, shape: BodyShape, P: np.ndarray) -> None:
    """Arm bones move only what lies on an arm or around a shoulder (in place;
    limit() renormalizes the rest).

    Bone heat also gives them the belly and hips beside a hanging arm (125 body
    vertices at z 0.47-0.76 with up to 0.65, 2026-12-07), so a raised arm
    dragged belly fur out through the vest. A point keeps its arm weight as far
    as it lies nearer the arm's surface than the rest of the body's, and keeps
    all of it within the shoulder blend, which must stretch with the arm.
    """
    on_arm = arm_share(shape, P)
    mirrored = np.column_stack([np.abs(P[:, 0]), P[:, 1], P[:, 2]])
    shoulder = 1.0 - smoothstep(SHOULDER_FREE[0], SHOULDER_FREE[1],
                                np.linalg.norm(mirrored - np.asarray(A.SHOULDER_JOINT), axis=1))
    keep = np.maximum(on_arm, shoulder)
    for side, here in (("L", P[:, 0] > 0.0), ("R", P[:, 0] <= 0.0)):
        for bone in ARM_CHAIN:
            W[here, names.index(f"DEF-{bone}.{side}")] *= keep[here]


def hang_from_girdle(W: np.ndarray, names: list, shape: BodyShape, P: np.ndarray) -> None:
    """Under the vest's cover, arm weight goes over to the shoulder bone (in place).

    The vest copies the fur's weights, but its triangles are coarser than the
    body's: where arm weight changed fast under it, a raised arm moved fur and
    vest apart, pushing belly fur out through the vest and tearing its armhole
    (Celebrate, 2026-12-07). Fur and vest under the cover now hang from the
    shoulder girdle together; arm weight fades back in over GIRDLE_FADE toward
    the vest's edge (kit.vest_sdf's cut), so the armhole still opens with the arm.
    """
    others = np.minimum.reduce([shape.arms(P) + K.ARMHOLE_GAP, shape.head_core(P) + K.COLLAR_GAP,
                                shape.neck(P) + K.COLLAR_GAP, shape.legs(P) + K.LEG_GAP])
    cover = (smoothstep(0.0, GIRDLE_FADE, others - shape.torso(P))
             * smoothstep(K.VEST_HEM_Z, K.VEST_HEM_Z + GIRDLE_FADE, P[:, 2]))
    for side, here in (("L", P[:, 0] > 0.0), ("R", P[:, 0] <= 0.0)):
        shoulder = names.index(f"DEF-shoulder.{side}")
        for bone in ARM_CHAIN:
            move(W, names.index(f"DEF-{bone}.{side}"), shoulder, 1.0 - cover * here)


def arm_share(shape: BodyShape, P: np.ndarray) -> np.ndarray:
    """0..1: how far each point lies nearer an arm's surface than the rest of the body's."""
    rest = np.minimum.reduce([shape.torso(P), shape.neck(P), shape.head_core(P), shape.legs(P), shape.tail(P)])
    return smoothstep(ARM_OWN[0], ARM_OWN[1], rest - shape.arms(P))


def transfer(points: np.ndarray, body: bpy.types.Object, W_body: np.ndarray,
             shape: BodyShape | None = None) -> np.ndarray:
    """Weights at the nearest body point, interpolated over its triangle.

    With ``shape``, only triangles on the torso side count (every corner
    nearer the rest of the body than an arm). A vest panel beside a hanging
    arm lies nearer the arm's inner face than the torso under it, so it
    copied arm weight up to 0.98 and a raised arm dragged it along,
    stretching its edges up to 23.5x (Celebrate, 2026-12-07).
    """
    me = body.data
    me.calc_loop_triangles()
    tris = np.empty(len(me.loop_triangles) * 3, dtype=np.int64)
    me.loop_triangles.foreach_get("vertices", tris)
    tris = tris.reshape(-1, 3)
    co = meshing.vertices(me)
    if shape is not None:
        tris = tris[(arm_share(shape, co)[tris] < 0.5).all(axis=1)]
    bvh = BVHTree.FromPolygons(co.tolist(), tris.tolist())
    out = np.zeros((len(points), W_body.shape[1]))
    for i, p in enumerate(points):
        loc, _, index, _ = bvh.find_nearest(Vector(p))
        if index is None:
            raise ValueError(f"skin: no body surface near {p}")
        out[i] = barycentric(np.array(loc), co[tris[index]]) @ W_body[tris[index]]
    return out


def barycentric(p: np.ndarray, corners: np.ndarray) -> np.ndarray:
    a, b, c = corners
    v0, v1, v2 = b - a, c - a, p - a
    d00, d01, d11 = v0 @ v0, v0 @ v1, v1 @ v1
    d20, d21 = v2 @ v0, v2 @ v1
    den = d00 * d11 - d01 * d01
    if den <= 1e-18:                          # sliver triangle: its nearest corner
        lam = np.zeros(3)
        lam[np.argmin(np.linalg.norm(corners - p, axis=1))] = 1.0
        return lam
    v = (d11 * d20 - d01 * d21) / den
    w = (d00 * d21 - d01 * d20) / den
    lam = np.clip(np.array([1.0 - v - w, v, w]), 0.0, 1.0)
    return lam / lam.sum()


# ------------------------------------------------------------- other parts

def skin_joined(obj: bpy.types.Object, ranges: dict, arm: bpy.types.Object, body: bpy.types.Object,
                W_body: np.ndarray, shape: BodyShape) -> None:
    """Weights for a joined mesh, part by part (``ranges`` from game.join)."""
    names = bone_names(arm)
    P = meshing.vertices(obj.data) @ np.array(obj.matrix_world)[:3, :3].T + np.array(obj.matrix_world)[:3, 3]
    W = np.zeros((len(P), len(names)))
    for key, (start, end) in ranges.items():
        if key in RIGID:
            W[start:end, names.index(RIGID[key])] = 1.0
        elif key in FROM_BODY:
            W[start:end] = transfer(P[start:end], body, W_body, shape if key in GARMENTS else None)
            confine_arms(W[start:end], names, shape, P[start:end])
        elif key == "brows":
            side = np.where(P[start:end, 0] > 0.0, names.index("DEF-brow.L"), names.index("DEF-brow.R"))
            W[np.arange(start, end), side] = 1.0
        else:
            raise ValueError(f"skin: no weight rule for part {key!r}")
    write_weights(obj, names, limit(W))
    bind(obj, arm)


def bind(obj: bpy.types.Object, arm: bpy.types.Object) -> None:
    world = obj.matrix_world.copy()
    obj.parent = arm
    obj.matrix_world = world
    obj.modifiers.new("Armature", "ARMATURE").object = arm


def parent_to_bone(obj: bpy.types.Object, arm: bpy.types.Object, bone: str) -> None:
    world = obj.matrix_world.copy()
    obj.parent = arm
    obj.parent_type = "BONE"
    obj.parent_bone = bone
    bpy.context.view_layer.update()
    obj.matrix_world = world


def skin(objects: dict, ranges: dict, arm: bpy.types.Object, shape: BodyShape) -> None:
    body = objects["GEO_Bossy_Body"]
    W_body = skin_body(body, arm, shape)
    for name in ("GEO_Bossy_Face", "GEO_Bossy_Kit"):
        skin_joined(objects[name], ranges[name], arm, body, W_body, shape)
    for name, bone in BONE_PARENT.items():
        parent_to_bone(objects[name], arm, bone)
    bpy.context.view_layer.update()
    check(objects, arm)


def check(objects: dict, arm: bpy.types.Object) -> None:
    """Every shipped object hangs off the rig; skinned vertices have 1-4 bone weights summing to 1."""
    names = set(bone_names(arm))
    for name, obj in sorted(objects.items()):
        if obj.parent != arm:
            raise ValueError(f"skin: {name} is not parented to {arm.name}")
        if name in BONE_PARENT:
            if obj.parent_type != "BONE" or obj.parent_bone != BONE_PARENT[name]:
                raise ValueError(f"skin: {name} should hang off {BONE_PARENT[name]}")
            continue
        unknown = {vg.name for vg in obj.vertex_groups} - names
        if unknown or not obj.vertex_groups:
            raise ValueError(f"skin: {name} groups {sorted(unknown) or 'none'} are not bones")
        counts = np.array([len(v.groups) for v in obj.data.vertices])
        sums = np.array([sum(g.weight for g in v.groups) for v in obj.data.vertices])
        if counts.min() < 1 or counts.max() > MAX_INFLUENCES or np.abs(sums - 1.0).max() > 1e-3:
            raise ValueError(f"skin: {name}: influences {counts.min()}-{counts.max()}, "
                             f"weight sums {sums.min():.4f}-{sums.max():.4f}")
        print(f"skin: {name}: {len(obj.vertex_groups)} bones, at most {counts.max()} per vertex")
