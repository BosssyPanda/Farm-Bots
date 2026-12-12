"""Bossy's armature: the plan's 38 deform bones (AGENTS.md 6.5), placed from anatomy.

Body 15: root, hips, spine x2, neck, head, jaw, eyes/brows/ears L/R, tail, belly.
Arms 2 x 5: shoulder, upper arm, forearm, hand, fingers. Legs 2 x 4: thigh, shin,
foot, toe. Pack 5: pack plus 4 rotor arms (hub to motor, so TakeOff can unfold
them); each rotor and its blur disc hangs off its rotor arm and spins in code.
Every bone is named DEF-*; left/right bones end in .L/.R with roll 0, which is
Blender's own mirror convention.
"""
import bpy
import numpy as np

from lib.sdf import euler

from . import anatomy as A
from .body import BodyShape
from .kit import Kit

BONE_COUNT = 38
FLIP = np.array([-1.0, 1.0, 1.0])


def _v(p) -> np.ndarray:
    return np.asarray(p, dtype=np.float64)


def bone_table(shape: BodyShape, kit: Kit) -> list:
    """(name, head, tail, parent, connected) for all 38 bones."""
    eye_c, eye_f = shape.eye_center_left, shape.eye_forward_left
    ear_c, _, ear_rot = A.EAR
    ear_up = euler(*ear_rot) @ np.array([0.0, 0.0, 1.0])
    paw = _v(A.PAW[0])
    wrist = _v(A.WRIST)
    hand_tip = wrist + (paw - wrist) * 1.6
    ankle = _v(A.ANKLE)
    ball = np.array([A.FOOT[0][0], -0.090, 0.035])

    body = [
        ("DEF-root", (0.0, 0.0, 0.0), (0.0, 0.0, 0.15), None, False),
        ("DEF-hips", (0.0, 0.015, 0.44), (0.0, 0.0, 0.57), "DEF-root", False),
        ("DEF-spine.01", (0.0, 0.0, 0.57), (0.0, 0.0, 0.68), "DEF-hips", True),
        ("DEF-spine.02", (0.0, 0.0, 0.68), (0.0, 0.0, 0.79), "DEF-spine.01", True),
        ("DEF-neck", (0.0, 0.0, 0.79), (0.0, 0.01, 0.88), "DEF-spine.02", True),
        ("DEF-head", (0.0, 0.01, 0.88), (0.0, 0.01, A.HEIGHT), "DEF-neck", True),
        ("DEF-jaw", (0.0, -0.03, 0.905), (0.0, -0.14, 0.87), "DEF-head", False),
        ("DEF-tail", (0.0, 0.18, 0.44), (0.0, 0.27, 0.42), "DEF-hips", False),
        ("DEF-belly", (0.0, -0.10, 0.56), (0.0, -0.22, 0.56), "DEF-spine.01", False),
    ]
    left = [
        ("DEF-eye.L", eye_c, eye_c + eye_f * 0.04, "DEF-head", False),
        ("DEF-brow.L", (0.066, -0.120, 1.030), (0.066, -0.160, 1.036), "DEF-head", False),
        ("DEF-ear.L", _v(ear_c) - ear_up * 0.045, _v(ear_c) + ear_up * 0.055, "DEF-head", False),
        ("DEF-shoulder.L", (0.05, 0.0, 0.775), A.SHOULDER_JOINT, "DEF-spine.02", False),
        ("DEF-upper_arm.L", A.SHOULDER_JOINT, A.ELBOW, "DEF-shoulder.L", True),
        ("DEF-forearm.L", A.ELBOW, A.WRIST, "DEF-upper_arm.L", True),
        ("DEF-hand.L", A.WRIST, hand_tip, "DEF-forearm.L", True),
        ("DEF-fingers.L", hand_tip, hand_tip + (paw - wrist) * 0.6, "DEF-hand.L", True),
        ("DEF-thigh.L", A.HIP, A.KNEE, "DEF-hips", False),
        ("DEF-shin.L", A.KNEE, ankle, "DEF-thigh.L", True),
        ("DEF-foot.L", ankle, ball, "DEF-shin.L", True),
        ("DEF-toe.L", ball, ball + np.array([0.0, -0.085, 0.0]), "DEF-foot.L", True),
    ]
    right = [(n[:-2] + ".R", _v(h) * FLIP, _v(t) * FLIP, p[:-2] + ".R" if p.endswith(".L") else p, c)
             for n, h, t, p, c in left]
    pack = [("DEF-pack", kit.pack_center, kit.hub, "DEF-spine.02", False)]
    pack += [(f"DEF-rotor_arm.{name}", kit.hub, motor, "DEF-pack", False)
             for name, motor in sorted(kit.motor_points().items())]
    table = body + left + right + pack
    if len(table) != BONE_COUNT:
        raise ValueError(f"rig: {len(table)} bones, the plan says {BONE_COUNT}")
    return table


def build_armature(shape: BodyShape, kit: Kit, name: str = "RIG_Bossy_Armature") -> bpy.types.Object:
    arm = bpy.data.armatures.new(name)
    obj = bpy.data.objects.new(name, arm)
    bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    for bone_name, head, tail, parent, connected in bone_table(shape, kit):
        eb = arm.edit_bones.new(bone_name)
        eb.head, eb.tail, eb.roll = tuple(_v(head)), tuple(_v(tail)), 0.0
        if parent:
            eb.parent = arm.edit_bones[parent]
            eb.use_connect = connected
        eb.use_deform = True
    bpy.ops.object.mode_set(mode="OBJECT")
    return obj
