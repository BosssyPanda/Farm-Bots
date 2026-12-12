"""Bossy's 4 review poses for gate V2 (AGENTS.md 9), one per key moment of the
6.5 clip list: Idle (clipboard check), Celebrate (pass), Sulk (fail) and
TakeOff (run start, rotors spinning as blur discs).

A pose turns bones by rotations about armature axes (+X Bossy's left, -Y
forward, +Z up), each applied in its parent's posed frame, so a pose reads
as the joint motions it lists: ("X", 15) on DEF-head nods the head 15 degrees
forward. ``sym`` writes a left turn and its mirror: X turns keep their sign,
Y and Z turns flip.
"""
import math
from dataclasses import dataclass, field

import bpy
from mathutils import Matrix, Quaternion, Vector

from .kit import BOARD_YAW

AXES = {"X": Vector((1.0, 0.0, 0.0)), "Y": Vector((0.0, 1.0, 0.0)), "Z": Vector((0.0, 0.0, 1.0))}
# the clipboard at rest: its paper faces out of the left paw, BOARD_YAW toward the front; its clip is up
BOARD_REST = ((math.cos(math.radians(BOARD_YAW)), math.sin(math.radians(BOARD_YAW)), 0.0), (0.0, 0.0, 1.0))
ROTORS = ("FL", "FR", "BL", "BR")
FACE = "GEO_Bossy_Face"


@dataclass(frozen=True)
class Pose:
    turns: dict                                   # bone -> ((axis, degrees), ...), applied in order
    morphs: dict = field(default_factory=dict)    # shape key -> weight
    aims: dict = field(default_factory=dict)      # bone -> (rest directions, target directions)
    lift: float = 0.0                             # m, the whole body up off the ground
    spinning: bool = False                        # rotors shown as blur discs


def gaze(*turns: tuple) -> dict:
    """Both eyes turned the same way (a look, not a mirror)."""
    return {"DEF-eye.L": turns, "DEF-eye.R": turns}


def sym(bone: str, *turns: tuple) -> dict:
    """DEF-<bone>.L with ``turns`` and DEF-<bone>.R with their mirror."""
    mirrored = tuple((axis, deg if axis == "X" else -deg) for axis, deg in turns)
    return {f"DEF-{bone}.L": turns, f"DEF-{bone}.R": mirrored}


POSES = {
    "Idle": Pose(
        turns={
            "DEF-upper_arm.L": (("Y", 33.0), ("X", -14.0)),
            "DEF-forearm.L": (("X", -84.0), ("Z", -50.0)),
            "DEF-upper_arm.R": (("Y", -18.0),),
            "DEF-forearm.R": (("X", -12.0),),
            "DEF-neck": (("X", 6.0),),
            "DEF-head": (("X", 14.0), ("Z", 14.0)),
            **gaze(("X", 10.0), ("Z", 12.0)),
        },
        # paper faces the eyes; the clip end, where the paw grips, points back at the body,
        # so the board reaches forward and up out of the paw
        aims={"DEF-hand.L": (BOARD_REST, ((-0.25, 0.70, 0.67), (0.0, 0.69, -0.72)))},
        morphs={"BrowFurrow": 0.35},
    ),
    "Celebrate": Pose(
        turns={
            **sym("shoulder", ("Y", -12.0)),                 # a shrug carries the vest's shoulders up
            **sym("upper_arm", ("Y", -70.0), ("X", -15.0)),
            **sym("forearm", ("X", -35.0)),
            "DEF-spine.02": (("X", -5.0),),
            "DEF-head": (("X", -12.0),),
        },
        # the clipboard waved high: paper to the front, clip up and tipped out
        aims={"DEF-hand.L": (BOARD_REST, ((0.0, -0.97, 0.25), (0.30, 0.0, 0.95)))},
        morphs={"Happy": 1.0, "Talk_A": 0.45},
    ),
    "Sulk": Pose(
        turns={
            "DEF-spine.01": (("X", 6.0),),
            "DEF-spine.02": (("X", 8.0),),
            "DEF-neck": (("X", 8.0),),
            "DEF-head": (("X", 14.0),),
            **gaze(("X", 12.0)),
            **sym("shoulder", ("Y", 8.0)),
            **sym("upper_arm", ("Y", 22.0), ("X", -10.0)),
        },
        morphs={"Sulk": 1.0},
    ),
    "TakeOff": Pose(
        turns={
            **sym("upper_arm", ("Y", -22.0)),
            **sym("forearm", ("X", -20.0)),
            **sym("thigh", ("X", -10.0)),
            **sym("shin", ("X", 16.0)),
            **sym("foot", ("X", 24.0)),
            "DEF-head": (("X", -14.0),),
            **gaze(("X", -10.0)),
            "DEF-rotor_arm.FL": (("Y", -12.0),), "DEF-rotor_arm.BL": (("Y", -12.0),),
            "DEF-rotor_arm.FR": (("Y", 12.0),), "DEF-rotor_arm.BR": (("Y", 12.0),),
        },
        morphs={"Happy": 0.7, "Surprised": 0.3},
        lift=0.12,
        spinning=True,
    ),
}


def frame(a: tuple, b: tuple) -> Matrix:
    """Rotation whose columns are a, b (made square to a) and a x b."""
    a = Vector(a).normalized()
    b = (Vector(b) - Vector(b).project(a)).normalized()
    return Matrix((a, b, a.cross(b))).transposed()


def set_morphs(weights: dict) -> None:
    """Face shape keys to ``weights``; every key not named goes to 0."""
    keys = bpy.data.objects[FACE].data.shape_keys.key_blocks
    unknown = set(weights) - {k.name for k in keys}
    if unknown:
        raise ValueError(f"poses: no shape keys {sorted(unknown)}")
    for key in keys[1:]:
        key.value = weights.get(key.name, 0.0)


def show_spinning(spinning: bool) -> None:
    for n in ROTORS:
        bpy.data.objects[f"GEO_Bossy_Rotor.{n}"].hide_render = spinning
        bpy.data.objects[f"FX_Bossy_Blur.{n}"].hide_render = not spinning


def reset(arm: bpy.types.Object) -> None:
    for pb in arm.pose.bones:
        pb.rotation_mode = "QUATERNION"
        pb.rotation_quaternion = Quaternion()
        pb.location = (0.0, 0.0, 0.0)
    set_morphs({})
    show_spinning(False)


def apply(arm: bpy.types.Object, name: str) -> None:
    pose = POSES[name]
    reset(arm)
    for bone, turns in pose.turns.items():
        q = Quaternion()
        for axis, deg in turns:
            q = Quaternion(AXES[axis], math.radians(deg)) @ q
        rest = arm.data.bones[bone].matrix_local.to_3x3()
        arm.pose.bones[bone].rotation_quaternion = (rest.inverted() @ q.to_matrix() @ rest).to_quaternion()
    bpy.context.view_layer.update()
    for bone, (rest_dirs, target_dirs) in pose.aims.items():
        # turn the bone so its rest directions point at the targets, whatever its parents did
        parent = arm.data.bones[bone].parent
        moved = arm.pose.bones[parent.name].matrix.to_3x3() @ parent.matrix_local.to_3x3().inverted()
        turn = moved.inverted() @ frame(*target_dirs) @ frame(*rest_dirs).transposed()
        rest = arm.data.bones[bone].matrix_local.to_3x3()
        arm.pose.bones[bone].rotation_quaternion = (rest.inverted() @ turn @ rest).to_quaternion()
    root = arm.data.bones["DEF-root"].matrix_local.to_3x3()
    arm.pose.bones["DEF-root"].location = root.inverted() @ Vector((0.0, 0.0, pose.lift))
    set_morphs(pose.morphs)
    show_spinning(pose.spinning)
    bpy.context.view_layer.update()
