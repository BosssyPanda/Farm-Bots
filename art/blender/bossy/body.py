"""Bossy's body as signed-distance shapes, plus the panda marking mask.

The mask is 0 on white fur and 1 on black fur: ears, eye patches, nose, lip
line, forelegs with the shoulder band, and hind legs (real giant panda
markings). Region ownership compares component distances, so marking edges
follow the creases where limbs meet the body.
"""
import numpy as np

from lib import sdf
from lib.sdf import euler, smax, smin, smoothstep

from . import anatomy as A


def ellipsoid(spec):
    if len(spec) == 3:
        center, radii, rot = spec
        return sdf.ellipsoid(center, radii, euler(*rot))
    center, radii = spec
    return sdf.ellipsoid(center, radii)


def smin_var(a: np.ndarray, b: np.ndarray, k: np.ndarray) -> np.ndarray:
    """Polynomial smooth minimum with a per-point blend radius."""
    k = np.maximum(k, 1e-6)
    h = np.maximum(k - np.abs(a - b), 0.0) / k
    return np.minimum(a, b) - h * h * k * 0.25


def unit(v) -> np.ndarray:
    v = np.asarray(v, dtype=np.float64)
    return v / np.linalg.norm(v)


def surface_point(f, origin, direction, t_max: float = 0.6, iters: int = 40) -> np.ndarray:
    """First point where f turns negative along origin + t * direction."""
    o, d = np.asarray(origin, dtype=np.float64), unit(direction)
    ts = np.linspace(0.0, t_max, 481)
    vals = f(o[None, :] + ts[:, None] * d[None, :])
    inside = np.flatnonzero(vals < 0.0)
    if inside.size == 0 or inside[0] == 0:
        raise ValueError(f"surface_point: ray from {origin} along {direction} does not enter the shape")
    lo, hi = ts[inside[0] - 1], ts[inside[0]]
    for _ in range(iters):
        mid = 0.5 * (lo + hi)
        if f((o + mid * d)[None, :])[0] < 0.0:
            hi = mid
        else:
            lo = mid
    return o + 0.5 * (lo + hi) * d


def polyline_distance(P: np.ndarray, pts: np.ndarray) -> np.ndarray:
    """Distance from each point of P to a 3D polyline."""
    best = np.full(len(P), np.inf)
    for a, b in zip(pts[:-1], pts[1:]):
        ab = b - a
        t = np.clip(((P - a) @ ab) / float(ab @ ab), 0.0, 1.0)
        best = np.minimum(best, sdf.length(P - a - t[:, None] * ab))
    return best


class BodyShape:
    """All of Bossy's fur-covered body as one signed-distance field."""

    def __init__(self) -> None:
        self._build_head()
        self._place_eyes()
        self._build_body()
        self._build_markings()

    # ------------------------------------------------------------ head
    def _build_head(self) -> None:
        cranium = ellipsoid(A.CRANIUM)
        cheeks = sdf.mirror_x(ellipsoid(A.CHEEK))
        jaw = ellipsoid(A.JAW)
        muzzle = ellipsoid(A.MUZZLE)
        brows = sdf.mirror_x(ellipsoid(A.BROW))
        self.nose = ellipsoid(A.NOSE)

        center, radii, rot_deg = A.EAR
        rot = euler(*rot_deg)
        front = rot @ np.array([0.0, -1.0, 0.0])
        cup_offset, cup_radii = A.EAR_CUP
        ear_outer = sdf.ellipsoid(center, radii, rot)
        ear_cup = sdf.ellipsoid(np.asarray(center) + front * cup_offset, cup_radii, rot)
        self.ear_left = lambda P: smax(ear_outer(P), -ear_cup(P), 0.008)
        self.ears = sdf.mirror_x(self.ear_left)

        def head_core(P):
            d = smin(cranium(P), cheeks(P), A.K_CHEEK)
            d = smin(d, jaw(P), A.K_JAW)
            d = smin(d, muzzle(P), A.K_MUZZLE)
            d = smin(d, brows(P), A.K_BROW)
            d = smin(d, self.nose(P), A.K_NOSE)
            return smin(d, self.ears(P), A.K_EAR)

        self.head_core = head_core

    def _place_eyes(self) -> None:
        fwd = unit(A.EYE_FORWARD)
        surface = surface_point(self.head_core, (A.EYE_X, -0.45, A.EYE_Z), (0.0, 1.0, 0.0))
        self.eye_forward_left = fwd
        self.eye_center_left = surface + fwd * (A.EYE_OUT - A.EYE_RADIUS)
        socket = sdf.mirror_x(sdf.sphere(self.eye_center_left, A.EYE_RADIUS + A.SOCKET_CLEAR))
        self.head = lambda P: smax(self.head_core(P), -socket(P), 0.008)

    # ------------------------------------------------------------ body
    def _build_body(self) -> None:
        belly, chest, rump = ellipsoid(A.BELLY), ellipsoid(A.CHEST), ellipsoid(A.RUMP)
        shoulders = sdf.mirror_x(sdf.sphere(*A.SHOULDER))
        self.neck = sdf.capsule(*A.NECK)

        def torso(P):
            d = smin(belly(P), chest(P), A.K_TORSO)
            d = smin(d, rump(P), A.K_TORSO)
            return smin(d, shoulders(P), A.K_SHOULDER_BALL)

        self.torso = torso

        upper = sdf.round_cone(A.SHOULDER_JOINT, A.ELBOW, *A.UPPER_ARM_R)
        fore = sdf.round_cone(A.ELBOW, A.WRIST, *A.FOREARM_R)
        paw = ellipsoid(A.PAW)
        self.arms = sdf.mirror_x(lambda P: smin(smin(upper(P), fore(P), 0.04), paw(P), 0.035))

        thigh = sdf.round_cone(A.HIP, A.KNEE, *A.THIGH_R)
        shin = sdf.round_cone(A.KNEE, A.ANKLE, *A.SHIN_R)
        foot = ellipsoid(A.FOOT)
        self.legs = sdf.mirror_x(lambda P: smin(smin(thigh(P), shin(P), 0.04), foot(P), 0.04))
        self.tail = ellipsoid(A.TAIL)
        joint = np.asarray(A.SHOULDER_JOINT)

        def with_head(head):
            def body(P):
                d = smin(torso(P), self.neck(P), A.K_NECK)
                d = smin(d, head(P), A.K_HEAD)
                q = P.copy()
                q[:, 0] = np.abs(q[:, 0])
                k = A.K_ARM * (1.0 - smoothstep(0.08, 0.20, sdf.length(q - joint)))
                d = smin_var(d, self.arms(P), k)
                d = smin(d, self.legs(P), A.K_LEG)
                d = smin(d, self.tail(P), A.K_TAIL)
                return smax(d, -P[:, 2], 0.006)
            return body

        self.body = with_head(self.head)
        # The game mesh keeps the head closed over the eyes: coarse triangles across a
        # concave socket would cut into the eyeballs, and the lids hide where they meet.
        self.body_closed = with_head(self.head_core)

    # ------------------------------------------------------- markings
    def _build_markings(self) -> None:
        self.patch = sdf.mirror_x(ellipsoid(A.PATCH))

        def on_face(xz):
            x, z = xz
            return surface_point(self.head_core, (x, -0.45, z), (0.0, 1.0, 0.0))

        half = np.array([on_face(p) for p in A.MOUTH_LINE])
        mirrored = half[::-1].copy()
        mirrored[:, 0] *= -1.0
        self.mouth_line = np.vstack([mirrored[:-1], half])
        self.philtrum = np.array([on_face(p) for p in A.PHILTRUM])

    def mask(self, P: np.ndarray, mouth: bool = True) -> np.ndarray:
        """Black-fur mask. ``mouth=False`` leaves out the lip line (the game mesh draws
        the mouth with its own morphing decal) and keeps the philtrum."""
        torso = self.torso(P)
        head = self.head_core(P)
        m = smoothstep(0.012, 0.003, self.ears(P))
        m = np.maximum(m, smoothstep(0.003, -0.003, self.patch(P)) * (head < 0.02))
        m = np.maximum(m, smoothstep(0.004, 0.0005, self.nose(P)))
        lips = polyline_distance(P, self.philtrum)
        if mouth:
            lips = np.minimum(lips, polyline_distance(P, self.mouth_line))
        m = np.maximum(m, smoothstep(A.MOUTH_LINE_WIDTH, A.MOUTH_LINE_WIDTH * 0.45, lips))
        m = np.maximum(m, smoothstep(0.006, -0.006, self.arms(P) - torso))
        band_z = np.interp(P[:, 1], [-0.20, 0.20], [A.BAND_Z_FRONT, A.BAND_Z_BACK])
        torso_owned = smoothstep(0.010, -0.010, np.minimum(torso, self.neck(P)) - head)
        m = np.maximum(m, smoothstep(band_z - 0.008, band_z + 0.008, P[:, 2]) * torso_owned)
        m = np.maximum(m, smoothstep(0.008, -0.008, self.legs(P) - np.minimum(torso, self.tail(P))))
        return np.clip(m, 0.0, 1.0)
