"""Signed-distance modelling in numpy.

Units are meters, Z is up and characters face -Y (Blender's front view).
Every primitive returns a function ``f(P) -> d`` for points ``P`` of shape
(N, 3): ``d < 0`` inside, ``d > 0`` outside. Ellipsoids use Inigo Quilez's
first-order approximation, which is accurate near the surface; meshing and
projection only need the surface and its neighbourhood.
"""
import numpy as np


def vec(a):
    return np.asarray(a, dtype=np.float64)


def length(v):
    return np.sqrt(np.einsum("...i,...i->...", v, v))


def euler(rx=0.0, ry=0.0, rz=0.0):
    """Local-to-world rotation from Blender XYZ Euler angles in degrees."""
    x, y, z = np.radians([rx, ry, rz])
    cx, sx, cy, sy, cz, sz = np.cos(x), np.sin(x), np.cos(y), np.sin(y), np.cos(z), np.sin(z)
    rot_x = np.array([[1.0, 0.0, 0.0], [0.0, cx, -sx], [0.0, sx, cx]])
    rot_y = np.array([[cy, 0.0, sy], [0.0, 1.0, 0.0], [-sy, 0.0, cy]])
    rot_z = np.array([[cz, -sz, 0.0], [sz, cz, 0.0], [0.0, 0.0, 1.0]])
    return rot_z @ rot_y @ rot_x


def _local(P, center, rot):
    q = P - center
    return q if rot is None else q @ rot


# ---------------------------------------------------------------- primitives

def sphere(center, r):
    c = vec(center)
    return lambda P: length(P - c) - r


def ellipsoid(center, radii, rot=None):
    c, r = vec(center), vec(radii)
    r2 = r * r

    def f(P):
        q = _local(P, c, rot)
        k0 = length(q / r)
        k1 = length(q / r2)
        return k0 * (k0 - 1.0) / np.maximum(k1, 1e-12)
    return f


def round_cone(a, b, ra, rb):
    """Capsule whose radius changes linearly from ra at a to rb at b."""
    a, b = vec(a), vec(b)
    ba = b - a
    l2 = float(ba @ ba)
    rr = ra - rb
    a2 = l2 - rr * rr
    il2 = 1.0 / l2

    def f(P):
        pa = P - a
        y = pa @ ba
        z = y - l2
        x = pa * l2 - y[:, None] * ba
        x2 = np.einsum("ij,ij->i", x, x)
        y2 = y * y * l2
        z2 = z * z * l2
        k = np.sign(rr) * rr * rr * x2
        d_tip = np.sqrt(x2 + z2) * il2 - rb
        d_base = np.sqrt(x2 + y2) * il2 - ra
        d_side = (np.sqrt(x2 * a2 * il2) + y * rr) * il2 - ra
        return np.where(np.sign(z) * a2 * z2 > k, d_tip,
                        np.where(np.sign(y) * a2 * y2 < k, d_base, d_side))
    return f


def capsule(a, b, r):
    return round_cone(a, b, r, r)


def round_box(center, half, r, rot=None):
    c, h = vec(center), vec(half)

    def f(P):
        q = np.abs(_local(P, c, rot)) - h + r
        outside = length(np.maximum(q, 0.0))
        inside = np.minimum(np.max(q, axis=1), 0.0)
        return outside + inside - r
    return f


def cylinder(center, r, half_h, rot=None):
    """Capped cylinder along the local Z axis."""
    c = vec(center)

    def f(P):
        q = _local(P, c, rot)
        d = np.stack([np.hypot(q[:, 0], q[:, 1]) - r, np.abs(q[:, 2]) - half_h], axis=1)
        return np.minimum(np.max(d, axis=1), 0.0) + length(np.maximum(d, 0.0))
    return f


def half_space(point, normal):
    """Signed distance to a plane; positive on the side the normal points to."""
    p, n = vec(point), vec(normal)
    n = n / np.linalg.norm(n)
    return lambda P: (P - p) @ n


def segment_2d(a, b, r, axes=(0, 2)):
    """Distance to a 2D capsule in the plane of ``axes`` (an infinite prism)."""
    a, b = vec(a), vec(b)
    ba = b - a
    i, j = axes

    def f(P):
        pa = np.stack([P[:, i] - a[0], P[:, j] - a[1]], axis=1)
        h = np.clip(pa @ ba / float(ba @ ba), 0.0, 1.0)
        return length(pa - h[:, None] * ba) - r
    return f


def polyline_2d(points, r, axes=(0, 2)):
    segs = [segment_2d(points[i], points[i + 1], r, axes) for i in range(len(points) - 1)]
    return union(segs, k=0.0)


# --------------------------------------------------------------- combinators

def smin(a, b, k):
    if k <= 0.0:
        return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0.0) / k
    return np.minimum(a, b) - h * h * k * 0.25


def smax(a, b, k):
    return -smin(-a, -b, k)


def union(fs, k=0.0):
    fs = list(fs)

    def f(P):
        d = fs[0](P)
        for g in fs[1:]:
            d = smin(d, g(P), k)
        return d
    return f


def subtract(f, g, k=0.0):
    return lambda P: smax(f(P), -g(P), k)


def intersect(f, g, k=0.0):
    return lambda P: smax(f(P), g(P), k)


def offset(f, d):
    return lambda P: f(P) - d


def shell(f, center_offset, thickness):
    """A layer of ``thickness`` whose middle sits ``center_offset`` outside f."""
    return lambda P: np.abs(f(P) - center_offset) - 0.5 * thickness


def mirror_x(f):
    """Evaluate f with x replaced by |x| (left side shapes appear on both sides)."""
    def g(P):
        Q = P.copy()
        Q[:, 0] = np.abs(Q[:, 0])
        return f(Q)
    return g


def rotated(f, pivot, rot):
    """The shape of f turned by ``rot`` about ``pivot``."""
    p = vec(pivot)
    return lambda P: f((P - p) @ rot + p)


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


# ------------------------------------------------------------- field queries

def gradient(f, P, eps=1e-4):
    g = np.empty_like(P)
    for axis in range(3):
        d = np.zeros(3)
        d[axis] = eps
        g[:, axis] = (f(P + d) - f(P - d)) / (2.0 * eps)
    return g


def project(f, P, iters=6):
    """Newton steps that move points onto the zero set of f."""
    P = np.array(P, dtype=np.float64)
    for _ in range(iters):
        d = f(P)
        g = gradient(f, P)
        P -= (d / np.maximum(np.einsum("ij,ij->i", g, g), 1e-12))[:, None] * g
    return P


def normals(f, P):
    g = gradient(f, P)
    return g / np.maximum(length(g), 1e-12)[:, None]


def isosurface(f, bmin, bmax, voxel, slab_points=400_000):
    """Quad mesh of the zero set of f inside the box, via OpenVDB."""
    import openvdb

    bmin, bmax = vec(bmin), vec(bmax)
    dims = np.ceil((bmax - bmin) / voxel).astype(int) + 1
    axes = [bmin[i] + voxel * np.arange(dims[i]) for i in range(3)]
    values = np.empty(tuple(dims), dtype=np.float32)
    step = max(1, slab_points // int(dims[1] * dims[2]))
    for i0 in range(0, dims[0], step):
        i1 = min(dims[0], i0 + step)
        X, Y, Z = np.meshgrid(axes[0][i0:i1], axes[1], axes[2], indexing="ij")
        P = np.stack([X.ravel(), Y.ravel(), Z.ravel()], axis=1)
        values[i0:i1] = f(P).reshape(i1 - i0, dims[1], dims[2])
    if values.min() >= 0.0:
        raise ValueError("isosurface: the shape does not reach inside the box")
    if min(values[0].min(), values[-1].min(), values[:, 0].min(), values[:, -1].min(),
           values[:, :, 0].min(), values[:, :, -1].min()) < 0.0:
        raise ValueError("isosurface: the shape is clipped by the box; enlarge the bounds")
    grid = openvdb.FloatGrid()
    grid.copyFromArray(values)
    points, quads = grid.convertToQuads(isovalue=0.0)
    return points.astype(np.float64) * voxel + bmin, quads.astype(np.int64)
