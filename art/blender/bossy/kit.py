"""Bossy's foreman kit and drone-pack (AGENTS.md 6.5).

Hard hat, hi-vis work vest with reflective bands, clipboard, and a drone-pack
worn on two straps. The pack's 4 rotor arms hold the rotors in an X behind
the head, so the frame reads from the game camera's 25-65 degree tilt.
Each part is its own mesh named GEO_* (FX_* for the hidden rotor blur discs).
Curved parts are signed-distance meshes; flat parts (clipboard, straps, blur
discs) are exact low-poly meshes.
"""
import math

import bpy
import numpy as np

from lib import materials, meshing, sdf
from lib.sdf import euler, smax, smin, smoothstep

from . import anatomy as A
from .body import BodyShape, surface_point

# ------------------------------------------------------------------- vest
VEST_THICKNESS = 0.012         # outer surface this far outside the fur
VEST_INSET = 0.004             # inner surface buried this far inside the fur
VEST_HEM_Z = 0.470
ARMHOLE_GAP = 0.024
COLLAR_GAP = 0.012
LEG_GAP = 0.010
BANDS_Z = ((0.530, 0.562), (0.612, 0.644))   # reflective bands around the torso
BAND_X = (0.068, 0.098)                      # reflective bands over the shoulders
BAND_EDGE = 0.0015
VEST_BOUNDS = ((-0.34, -0.32, 0.45), (0.34, 0.30, 0.93))
VEST_VOXEL = 0.004

# --------------------------------------------------------------- hard hat
HAT_STYLE = "ears_through"     # or "between_ears"
HAT = {
    "ears_through": {
        "dome": ((0.0, 0.020, 1.115), (0.158, 0.178, 0.118)),
        "base_z": 1.124,                                          # the crown is cut on the brim's mid-plane
        "brim": ((0.0, 0.020, 1.124), (0.171, 0.191, 0.011)),
        "peak": ((0.0, -0.135, 1.122), (0.112, 0.060, 0.010)),   # visor ends 6 cm past the dome
        "ear_holes": True,
    },
    "between_ears": {
        "dome": ((0.0, 0.010, 1.168), (0.090, 0.125, 0.080)),
        "base_z": 1.172,
        "brim": ((0.0, 0.010, 1.176), (0.098, 0.134, 0.009)),
        "peak": ((0.0, -0.110, 1.175), (0.075, 0.060, 0.008)),
        "ear_holes": False,
    },
}
RIDGE_RADIUS = 0.013
RIDGE_SPAN = 62.0              # ridge runs this many degrees each side of the crown
EAR_HOLE_GAP = 0.007
BRIM_HALF = 0.004              # brim and visor are one plate 8 mm thick, its edge a half-round of this radius
VISOR_BLEND = 0.020            # smooth union of the brim and visor outlines
HAT_VOXEL = 0.003

# ------------------------------------------------------------- drone-pack
PACK_HALF = (0.135, 0.062, 0.140)
PACK_Z = 0.665
PACK_TILT = 12.0               # top leans forward with the back (back slopes ~12 deg)
PACK_EMBED = 0.030             # box front sunk this far into the back, then carved away
PACK_RADIUS = 0.045
PACK_STANDOFF = 0.006          # carved front keeps this gap to the vest; straps pass through
PANEL_HALF = (0.090, 0.006, 0.085)
HUB_RADIUS, HUB_HALF = 0.060, 0.016
HUB_SHIFT = (0.015, 0.004)     # hub (y, z) offset from the pack's top center
ROTOR_PLANE_Z = 0.835          # motor pods: chin and shoulder height, clear of the face
MOTORS = {"FL": (0.270, 0.220), "BL": (0.270, 0.540)}   # left side; the right mirrors x
ARM_RADIUS = 0.016
POD_RADIUS, POD_HALF = 0.030, 0.022
ROTOR_RADIUS, ROTOR_LIFT = 0.112, 0.032
BLADE_WIDTH, BLADE_THICKNESS, BLADE_PITCH = 0.034, 0.007, 10.0
ROTOR_SPIN = {"FL": 15.0, "FR": 75.0, "BL": 120.0, "BR": 40.0}   # parked blade angles
BLUR_RADIUS, BLUR_SEGMENTS = 0.118, 32
LED_RADIUS = 0.012
PACK_VOXEL, ROTOR_VOXEL = 0.003, 0.0018

# ---------------------------------------------------------------- straps
STRAP_X = 0.130
STRAP_WIDTH, STRAP_THICKNESS = 0.030, 0.006
STRAP_PIVOT = (0.0, 0.700)                          # (y, z) the shoulder arc turns around
STRAP_ARC = tuple(np.linspace(28.0, 166.0, 13))     # degrees from +Y (back) over the top
STRAP_FRONT_Z = (0.700, 0.660, 0.620)
STRAP_SIDE_Z = 0.592
STRAP_SIDE_AXIS = (0.0, -0.010)                     # (x, y) the under-arm rays aim at
STRAP_SIDE_ANGLES = tuple(np.linspace(-45.0, 60.0, 9))   # degrees around it, 0 = +X
STRAP_MAX_JUMP = 0.030
STRAP_SHARP_DEG = 40.0

# -------------------------------------------------------------- clipboard
BOARD_HALF = (0.004, 0.110, 0.150)       # thickness, width, height (half extents)
BOARD_YAW = -20.0                        # board face turned this far toward the front
BOARD_GRIP_LOCAL = (0.0, -0.085, 0.140)  # board point that sits in the paw
BOARD_GRIP_OFFSET = (0.028, 0.0, 0.0)
CLIP_HALF = (0.005, 0.034, 0.014)
PAPER_HALF = (0.096, 0.128)
PAPER_LIFT = 0.0006
PAPER_GRID = (12, 8)                     # the field as a printed 2D array
PAPER_PIXELS = (192, 256)


def ribbon(points: np.ndarray, normals: np.ndarray, width: float, thickness: float,
           sink: float = 0.001, sides: tuple = (0, 1, 2, 3)) -> tuple:
    """Rectangular section swept along ``points``, base on the surface, outward winding.

    ``sides`` picks the faces kept: 0 base (against the surface), 1 and 3 the
    edges, 2 the top. The game mesh drops the hidden base.
    """
    t = np.gradient(points, axis=0)
    t /= sdf.length(t)[:, None]
    side = np.cross(normals, t)
    side /= sdf.length(side)[:, None]
    up = np.cross(t, side)
    base = points - up * sink
    top = up * (thickness + sink)
    half = side * (0.5 * width)
    ring = np.stack([base - half, base + half, base + half + top, base - half + top], axis=1)
    quads = [(4 * i + k, 4 * i + (k + 1) % 4, 4 * i + 4 + (k + 1) % 4, 4 * i + 4 + k)
             for i in range(len(points) - 1) for k in sides]
    return ring.reshape(-1, 3), np.array(quads)


def disc(name: str, center: np.ndarray, radius: float, segments: int) -> bpy.types.Mesh:
    a = np.linspace(0.0, 2.0 * math.pi, segments, endpoint=False)
    v = np.stack([np.cos(a), np.sin(a), np.zeros_like(a)], axis=1) * radius + center
    return meshing.to_mesh(name, v, np.arange(segments)[None, :])


def ellipse_outline(center, radii):
    """Signed distance in plan (x, y) to an ellipse's outline (IQ's bound: exact on
    the axes and close near the outline, which is all the brim needs)."""
    c, r = np.asarray(center[:2], dtype=np.float64), np.asarray(radii[:2], dtype=np.float64)

    def f(P):
        q = P[:, :2] - c
        k0 = np.linalg.norm(q / r, axis=1)
        k1 = np.linalg.norm(q / (r * r), axis=1)
        return k0 * (k0 - 1.0) / np.maximum(k1, 1e-12)
    return f


def brim_outline(spec: dict):
    """Signed distance in plan to the brim's outline: brim and visor ellipses, blended."""
    brim, peak = ellipse_outline(*spec["brim"]), ellipse_outline(*spec["peak"])
    return lambda P: smin(brim(P), peak(P), VISOR_BLEND)


def brim_plate(spec: dict):
    """Brim and visor: a flat plate 2 * BRIM_HALF thick on the brim's mid-plane whose
    edge is a half-round. Not an offset ellipsoid: offsetting a flat ellipsoid's
    approximate distance flared its rim into two lips and grew the brim 17 mm and
    the visor 34 mm past their radii (measured 2026-12-07)."""
    outline, z = brim_outline(spec), spec["brim"][0][2]
    return lambda P: np.hypot(np.maximum(outline(P) + BRIM_HALF, 0.0), P[:, 2] - z) - BRIM_HALF


class Kit:
    def __init__(self, shape: BodyShape) -> None:
        self.shape = shape
        back_y = self.vest_back_y(0.0, PACK_Z)
        self.pack_rot = euler(PACK_TILT, 0.0, 0.0)
        self.pack_center = np.array([0.0, back_y + PACK_HALF[1] - PACK_EMBED, PACK_Z])
        top = self.pack_center + self.pack_rot @ np.array([0.0, 0.0, PACK_HALF[2]])
        self.hub = top + np.array([0.0, *HUB_SHIFT])

    def vest_back_y(self, x: float, z: float) -> float:
        """Y of the vest's outer surface on the back at (x, z)."""
        vest = lambda P: self.shape.body(P) - VEST_THICKNESS  # noqa: E731
        return float(surface_point(vest, (x, 0.70, z), (0.0, -1.0, 0.0))[1])

    # ------------------------------------------------------------ vest
    def vest_sdf(self):
        s = self.shape

        def f(P):
            b = s.body(P)
            shell = smax(b - VEST_THICKNESS, -(b + VEST_INSET), 0.004)
            others = np.minimum(s.arms(P) + ARMHOLE_GAP, s.head_core(P) + COLLAR_GAP)
            others = np.minimum(others, s.neck(P) + COLLAR_GAP)
            others = np.minimum(others, s.legs(P) + LEG_GAP)
            d = smax(shell, s.torso(P) - others, 0.006)
            return smax(d, VEST_HEM_Z - P[:, 2], 0.008)
        return f

    @staticmethod
    def vest_bands(P: np.ndarray) -> np.ndarray:
        def band(x, lo, hi):
            return smoothstep(lo - BAND_EDGE, lo + BAND_EDGE, x) * (1.0 - smoothstep(hi - BAND_EDGE, hi + BAND_EDGE, x))
        m = np.maximum(band(P[:, 2], *BANDS_Z[0]), band(P[:, 2], *BANDS_Z[1]))
        return np.maximum(m, band(np.abs(P[:, 0]), *BAND_X))

    def build_vest(self, pal) -> list:
        me = meshing.sdf_mesh("GEO_Bossy_Vest", self.vest_sdf(), *VEST_BOUNDS, VEST_VOXEL)
        meshing.keep_faces(me, self.shape.body(meshing.face_centers(me)) > -0.0015)
        meshing.point_attribute(me, "band", self.vest_bands(meshing.vertices(me)))
        obj = meshing.new_object("GEO_Bossy_Vest", me)
        obj.data.materials.append(vest_material(pal))
        return [obj]

    # ------------------------------------------------------------- hat
    def hat_sdf(self, style: str = HAT_STYLE):
        """Crown and brim meeting in a crease, as the game mesh builds them (apart)."""
        crown, brim = self.crown_sdf(style), self.brim_sdf(style)
        return lambda P: np.minimum(crown(P), brim(P))

    def crown_sdf(self, style: str = HAT_STYLE):
        """The crown with its ear holes."""
        shell = self.crown_shell(style)
        if not HAT[style]["ear_holes"]:
            return shell
        ears = self.shape.ears
        return lambda P: smax(shell(P), -(ears(P) - EAR_HOLE_GAP), 0.004)

    def brim_sdf(self, style: str = HAT_STYLE):
        """The brim plate with the ear notches cut square: an ear passes through
        the side brim too (16.7 mm deep, gap included, 2026-12-07)."""
        plate = brim_plate(HAT[style])
        if not HAT[style]["ear_holes"]:
            return plate
        ears = self.shape.ears
        return lambda P: np.maximum(plate(P), -(ears(P) - EAR_HOLE_GAP))

    def crown_shell(self, style: str = HAT_STYLE):
        """The hat's crown: dome cut flat at its base and the front-to-back ridge."""
        spec = HAT[style]
        dome = sdf.ellipsoid(*spec["dome"])
        (_, cy, cz), (_, ry, rz) = spec["dome"]
        a = np.radians(np.linspace(-RIDGE_SPAN, RIDGE_SPAN, 9))
        pts = np.stack([np.zeros_like(a), cy + 0.98 * ry * np.sin(a), cz + 0.98 * rz * np.cos(a)], axis=1)
        ridge = sdf.union([sdf.capsule(p, q, RIDGE_RADIUS) for p, q in zip(pts[:-1], pts[1:])])
        base = spec["base_z"]
        return lambda P: smin(smax(dome(P), base - P[:, 2], 0.004), ridge(P), 0.010)

    def build_hat(self, pal, style: str = HAT_STYLE) -> list:
        (_, cy, cz), (rx, ry, rz) = HAT[style]["dome"]
        bmin = (-rx - 0.04, cy - ry - 0.10, HAT[style]["base_z"] - 0.03)
        bmax = (rx + 0.04, cy + ry + 0.04, cz + rz + 0.03)
        me = meshing.sdf_mesh("GEO_Bossy_Hat", self.hat_sdf(style), bmin, bmax, HAT_VOXEL)
        obj = meshing.new_object("GEO_Bossy_Hat", me)
        obj.data.materials.append(materials.standard("M_Hat", pal["bossy.hat"], roughness=0.32))
        return [obj]

    # ------------------------------------------------------------ pack
    def pack_point(self, local) -> np.ndarray:
        return self.pack_center + self.pack_rot @ np.asarray(local, dtype=np.float64)

    def pack_sdf(self):
        rot, body = self.pack_rot, self.shape.body
        box = sdf.round_box(self.pack_center, PACK_HALF, PACK_RADIUS, rot)
        hub = sdf.cylinder(self.hub, HUB_RADIUS, HUB_HALF)
        panel = sdf.round_box(self.pack_point((0.0, PACK_HALF[1], 0.02)), PANEL_HALF, 0.005, rot)
        gap = VEST_THICKNESS + PACK_STANDOFF

        def f(P):
            d = smin(smin(box(P), hub(P), 0.020), panel(P), 0.004)
            return smax(d, -(body(P) - gap), 0.008)
        return f

    def motor_points(self) -> dict:
        pts = {}
        for name, (x, y) in MOTORS.items():
            pts[name] = np.array([x, y, ROTOR_PLANE_Z])
            pts[name.replace("L", "R")] = np.array([-x, y, ROTOR_PLANE_Z])
        return pts

    def arm_sdf(self, motor: np.ndarray):
        arm = sdf.capsule(self.hub + np.array([0.0, 0.0, 0.5 * HUB_HALF]), motor, ARM_RADIUS)
        pod = sdf.cylinder(motor, POD_RADIUS, POD_HALF)
        return lambda P: smin(arm(P), pod(P), 0.010)

    @staticmethod
    def rotor_sdf(motor: np.ndarray, spin_deg: float):
        c = motor + np.array([0.0, 0.0, ROTOR_LIFT])
        along = euler(0.0, 0.0, spin_deg) @ np.array([0.5 * ROTOR_RADIUS, 0.0, 0.0])
        radii = (0.52 * ROTOR_RADIUS, 0.5 * BLADE_WIDTH, 0.5 * BLADE_THICKNESS)
        blade_a = sdf.ellipsoid(c + along, radii, euler(BLADE_PITCH, 0.0, spin_deg))
        blade_b = sdf.ellipsoid(c - along, radii, euler(-BLADE_PITCH, 0.0, spin_deg))
        cap = sdf.cylinder(c, 0.015, 0.009)
        return lambda P: smin(smin(blade_a(P), blade_b(P), 0.006), cap(P), 0.006)

    def build_pack(self, pal) -> list:
        c = self.pack_center
        lo = (-0.19, c[1] - 0.13, c[2] - PACK_HALF[2] - 0.05)
        hi = (0.19, c[1] + 0.13, self.hub[2] + HUB_HALF + 0.03)
        me = meshing.sdf_mesh("GEO_Bossy_Pack", self.pack_sdf(), lo, hi, PACK_VOXEL)
        pack = meshing.new_object("GEO_Bossy_Pack", me)
        pack.data.materials.append(materials.standard("M_Pack", pal["bossy.pack"], roughness=0.45, metallic=0.25))
        out = [pack]

        led = meshing.new_object("GEO_Bossy_LED", meshing.uv_sphere("GEO_Bossy_LED", LED_RADIUS, 12, 8))
        led.location = tuple(self.pack_point((0.0, PACK_HALF[1] + 2.0 * PANEL_HALF[1], 0.075)))
        led.data.materials.append(materials.standard("M_LED", pal["bossy.led"], roughness=0.2,
                                                     emission=pal["bossy.led"], strength=6.0))
        out.append(led)

        dark = materials.standard("M_PackDark", pal["bossy.packDark"], roughness=0.5, metallic=0.3)
        rotor_mat = materials.standard("M_Rotor", pal["bossy.rotor"], roughness=0.35)
        blur_mat = blur_material(pal)
        span = np.array([ROTOR_RADIUS + 0.02, ROTOR_RADIUS + 0.02, 0.03])
        for name, motor in self.motor_points().items():
            lo, hi = np.minimum(self.hub, motor) - 0.05, np.maximum(self.hub, motor) + 0.05
            arm_name = f"GEO_Bossy_RotorArm.{name}"
            arm = meshing.new_object(arm_name, meshing.sdf_mesh(arm_name, self.arm_sdf(motor), lo, hi, PACK_VOXEL))
            arm.data.materials.append(dark)
            c = motor + np.array([0.0, 0.0, ROTOR_LIFT])
            rotor_name = f"GEO_Bossy_Rotor.{name}"
            rotor = meshing.new_object(rotor_name, meshing.sdf_mesh(
                rotor_name, self.rotor_sdf(motor, ROTOR_SPIN[name]), c - span, c + span, ROTOR_VOXEL))
            rotor.data.materials.append(rotor_mat)
            blur_name = f"FX_Bossy_Blur.{name}"
            blur = meshing.new_object(blur_name, disc(blur_name, c + np.array([0.0, 0.0, 0.002]),
                                                      BLUR_RADIUS, BLUR_SEGMENTS))
            blur.data.materials.append(blur_mat)
            blur.hide_render = True
            out += [arm, rotor, blur]

        out.append(self.build_straps(pal))
        return out

    # ---------------------------------------------------------- straps
    def strap_path(self) -> tuple:
        """Left strap centerline on the vest, plus the vest normals there.

        Rays hit the torso alone (never the head or the arms): over the
        shoulder they aim at a pivot inside it, down the chest they run along
        +Y, under the arm they aim at the torso axis. Each hit then snaps onto
        the full vest surface unless that moves it more than STRAP_MAX_JUMP.
        """
        torso = lambda P: self.shape.torso(P) - VEST_THICKNESS  # noqa: E731
        vest = lambda P: self.shape.body(P) - VEST_THICKNESS  # noqa: E731
        pivot = np.array([STRAP_X, *STRAP_PIVOT])
        hits = []
        for a in np.radians(STRAP_ARC):
            d = np.array([0.0, math.cos(a), math.sin(a)])
            hits.append(surface_point(torso, pivot + 0.6 * d, -d))
        for z in STRAP_FRONT_Z:
            hits.append(surface_point(torso, (STRAP_X, -0.6, z), (0.0, 1.0, 0.0)))
        axis = np.array([*STRAP_SIDE_AXIS, STRAP_SIDE_Z])
        for a in np.radians(STRAP_SIDE_ANGLES):
            d = np.array([math.cos(a), math.sin(a), 0.0])
            hits.append(surface_point(torso, axis + 0.6 * d, -d))
        hits = np.array(hits)
        snapped = sdf.project(vest, hits, iters=3)
        pts = np.where((sdf.length(snapped - hits) > STRAP_MAX_JUMP)[:, None], hits, snapped)
        gap = 0.5 * PACK_STANDOFF
        z_top, z_bottom = PACK_Z + PACK_HALF[2] - 0.040, PACK_Z - PACK_HALF[2] + 0.040
        top = np.array([STRAP_X, self.vest_back_y(STRAP_X, z_top) + gap, z_top])
        bottom = np.array([STRAP_X - 0.020, self.vest_back_y(STRAP_X - 0.020, z_bottom) + gap, z_bottom])
        pts = np.vstack([top, pts, bottom])
        return pts, sdf.normals(vest, pts)

    def build_straps(self, pal) -> bpy.types.Object:
        pts, nrm = self.strap_path()
        flip = np.array([-1.0, 1.0, 1.0])
        v_l, q_l = ribbon(pts, nrm, STRAP_WIDTH, STRAP_THICKNESS)
        v_r, q_r = ribbon(pts * flip, nrm * flip, STRAP_WIDTH, STRAP_THICKNESS)
        me = meshing.to_mesh("GEO_Bossy_Straps", np.vstack([v_l, v_r]), np.vstack([q_l, q_r + len(v_l)]))
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(STRAP_SHARP_DEG))
        obj = meshing.new_object("GEO_Bossy_Straps", me)
        obj.data.materials.append(materials.standard("M_Strap", pal["bossy.strap"], roughness=0.7))
        return obj

    # ------------------------------------------------------- clipboard
    def board_frame(self) -> tuple:
        rot = euler(0.0, 0.0, BOARD_YAW)
        grip = np.array(A.PAW[0]) + np.array(BOARD_GRIP_OFFSET)
        return grip - rot @ np.array(BOARD_GRIP_LOCAL), rot

    def build_clipboard(self, pal) -> list:
        center, rot = self.board_frame()
        board = meshing.new_object("GEO_Bossy_Clipboard", meshing.box("GEO_Bossy_Clipboard", center, BOARD_HALF, rot))
        board.data.materials.append(materials.standard("M_Board", pal["bossy.board"], roughness=0.55))

        clip_local = np.array([BOARD_HALF[0] + CLIP_HALF[0], 0.0, BOARD_HALF[2] - 0.016])
        clip = meshing.new_object("GEO_Bossy_Clip", meshing.box("GEO_Bossy_Clip", center + rot @ clip_local,
                                                                 CLIP_HALF, rot))
        clip.data.materials.append(materials.standard("M_Metal", pal["bossy.metal"], roughness=0.3, metallic=0.9))

        w, h = PAPER_HALF
        x = BOARD_HALF[0] + PAPER_LIFT
        local = np.array([[x, -w, -h], [x, w, -h], [x, w, h], [x, -w, h]])
        me = meshing.to_mesh("GEO_Bossy_Paper", local @ rot.T + center, np.array([[0, 1, 2, 3]]))
        uv = me.uv_layers.new(name="UVMap")
        uv.data.foreach_set("uv", np.array([0, 0, 1, 0, 1, 1, 0, 1], dtype=np.float32))
        paper = meshing.new_object("GEO_Bossy_Paper", me)
        img = materials.image_from_array("T_Bossy_Paper", paper_image(pal))
        paper.data.materials.append(materials.image_material("M_Paper", img, roughness=0.8))
        return [board, clip, paper]


def paper_image(pal) -> np.ndarray:
    """Cream sheet: a 12 x 8 grid with planted cells, then ruled lines (linear RGBA)."""
    width, height = PAPER_PIXELS
    ink, ok = np.array(pal["bossy.ink"]), np.array(pal["plan.ok"])
    img = np.tile(np.array(pal["bossy.paper"]), (height, width, 1)).astype(np.float64)
    cols, rows = PAPER_GRID
    x0, x1 = 14, width - 14
    y0 = 24
    y1 = y0 + int((x1 - x0) * rows / cols)
    for i in range(cols + 1):
        img[y0:y1 + 1, x0 + round(i * (x1 - x0) / cols)] = ink
    for j in range(rows + 1):
        img[y0 + round(j * (y1 - y0) / rows), x0:x1 + 1] = ink
    yy, xx = np.mgrid[0:height, 0:width]
    rng = np.random.default_rng(7)
    for _ in range(14):
        cx = x0 + (rng.integers(0, cols) + 0.5) * (x1 - x0) / cols
        cy = y0 + (rng.integers(0, rows) + 0.5) * (y1 - y0) / rows
        img[(xx - cx) ** 2 + (yy - cy) ** 2 < 9.0] = ok
    for k, frac in enumerate((0.72, 0.55, 0.64, 0.40)):
        y = y1 + 22 + k * 18
        img[y:y + 3, x0:x0 + int((x1 - x0) * frac)] = ink
    return np.flipud(img)


def vest_material(pal) -> bpy.types.Material:
    """Hi-vis vest: accent orange, reflective bands where the 'band' attribute is 1."""
    mat = materials.standard("M_Vest", pal["bossy.vest"], roughness=0.75, sheen=0.25)
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    attr = nt.nodes.new("ShaderNodeAttribute")
    attr.attribute_type = "GEOMETRY"
    attr.attribute_name = "band"
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.inputs["A"].default_value = pal["bossy.vest"]
    mix.inputs["B"].default_value = pal["bossy.reflective"]
    nt.links.new(attr.outputs["Fac"], mix.inputs["Factor"])
    nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
    rough = nt.nodes.new("ShaderNodeMapRange")
    rough.inputs["To Min"].default_value = 0.75
    rough.inputs["To Max"].default_value = 0.30
    nt.links.new(attr.outputs["Fac"], rough.inputs["Value"])
    nt.links.new(rough.outputs["Result"], bsdf.inputs["Roughness"])
    return mat


def blur_material(pal) -> bpy.types.Material:
    mat = materials.standard("M_RotorBlur", pal["bossy.rotor"], roughness=0.4)
    bsdf = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Alpha"].default_value = 0.22
    mat.surface_render_method = "BLENDED"
    return mat
