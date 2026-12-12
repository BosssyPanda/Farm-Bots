"""Paint textures by rasterizing UV triangles and evaluating functions per texel.

Arrays are (height, width, channels) with row 0 at the bottom (v = 0), the
layout of Blender image pixels. Colours are linear until ``save_image``.
"""
from pathlib import Path

import bpy
import numpy as np

BORDER_PX = 0.7                # texels this close outside a triangle are covered too


def corner_data(obj: bpy.types.Object, uv_name: str = "UVMap", local_name: str = "Local") -> dict:
    """Per-triangle corner arrays in world space: uv, position, normal, tangent, bitangent,
    plus "local" (the ``local_name`` UV map) when the mesh has one.

    Tangents are Blender's MikkTSpace tangents, the ones the glTF exporter
    writes; the bitangent is sign * cross(normal, tangent), as three.js
    builds it from the exported tangent.
    """
    me = obj.data
    if uv_name not in me.uv_layers:
        raise ValueError(f"texture: {obj.name} has no UV map {uv_name!r}")
    me.calc_tangents(uvmap=uv_name)
    me.calc_loop_triangles()
    n_loops = len(me.loops)
    tri_loops = np.empty(len(me.loop_triangles) * 3, dtype=np.int64)
    me.loop_triangles.foreach_get("loops", tri_loops)
    loop_vert = np.empty(n_loops, dtype=np.int64)
    me.loops.foreach_get("vertex_index", loop_vert)

    def loop_array(collection, prop, width):
        a = np.empty(n_loops * width, dtype=np.float32)
        collection.foreach_get(prop, a)
        return a.reshape(n_loops, width).astype(np.float64)

    uv = loop_array(me.uv_layers[uv_name].data, "uv", 2)
    local = loop_array(me.uv_layers[local_name].data, "uv", 2) if local_name in me.uv_layers else None
    tangent = loop_array(me.loops, "tangent", 3)
    sign = loop_array(me.loops, "bitangent_sign", 1)
    normal = loop_array(me.corner_normals, "vector", 3)
    co = np.empty(len(me.vertices) * 3, dtype=np.float32)
    me.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3).astype(np.float64)
    me.free_tangents()

    mw = np.array(obj.matrix_world)
    rot = mw[:3, :3]
    position = co[loop_vert] @ rot.T + mw[:3, 3]
    normal = unit(normal @ rot.T)
    tangent = unit(tangent @ rot.T)
    bitangent = unit(np.cross(normal, tangent) * sign)

    def tris(a):
        return a[tri_loops].reshape(-1, 3, a.shape[1])

    out = {"uv": tris(uv), "position": tris(position), "normal": tris(normal),
           "tangent": tris(tangent), "bitangent": tris(bitangent)}
    if local is not None:
        out["local"] = tris(local)
    return out


def unit(v: np.ndarray) -> np.ndarray:
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def rasterize(uv_tris: np.ndarray, corner_values: np.ndarray, size: int) -> tuple:
    """Interpolate per-corner values over the texels each UV triangle covers.

    Texels inside a triangle always take its values; texels up to BORDER_PX
    outside take them only if no triangle covers them, so islands get a
    clean edge without one triangle overwriting its neighbour.
    Returns (values (size, size, K), covered (size, size)).
    """
    k = corner_values.shape[2]
    out = np.zeros((size, size, k))
    inside_any = np.zeros((size, size), dtype=bool)
    covered = np.zeros((size, size), dtype=bool)
    px = uv_tris * size - 0.5
    for tri, vals in zip(px, corner_values):
        lo = np.floor(tri.min(axis=0) - BORDER_PX).astype(int)
        hi = np.ceil(tri.max(axis=0) + BORDER_PX).astype(int)
        x0, y0 = max(lo[0], 0), max(lo[1], 0)
        x1, y1 = min(hi[0], size - 1), min(hi[1], size - 1)
        if x1 < x0 or y1 < y0:
            continue
        a, b, c = tri
        e1, e2 = b - a, c - a
        den = e1[0] * e2[1] - e2[0] * e1[1]
        if abs(den) < 1e-9:
            continue
        xs, ys = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
        dx, dy = xs - a[0], ys - a[1]
        l1 = (dx * e2[1] - e2[0] * dy) / den
        l2 = (e1[0] * dy - dx * e1[1]) / den
        lam = np.stack([1.0 - l1 - l2, l1, l2], axis=-1)
        # barycentric coordinate times the height over the opposite edge = texels to that edge
        edges = np.array([np.linalg.norm(c - b), np.linalg.norm(c - a), np.linalg.norm(b - a)])
        dist = lam * (abs(den) / np.maximum(edges, 1e-9))
        near = (dist >= -BORDER_PX).all(axis=-1)
        if not near.any():
            continue
        inside = (dist >= 0.0).all(axis=-1)
        take = near & (inside | ~inside_any[ys, xs])
        out[ys[take], xs[take]] = lam[take] @ vals
        covered[ys[take], xs[take]] = True
        inside_any[ys[inside], xs[inside]] = True
    return out, covered


def dilate(values: np.ndarray, covered: np.ndarray, iterations: int = 16) -> np.ndarray:
    """Grow island borders outward so filtering and mipmaps never sample empty texels."""
    values, covered = values.copy(), covered.copy()
    for _ in range(iterations):
        acc = np.zeros_like(values)
        cnt = np.zeros(covered.shape)
        weighted = values * covered[..., None]
        for shift in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            acc += np.roll(weighted, shift, axis=(0, 1))
            cnt += np.roll(covered, shift, axis=(0, 1))
        grow = ~covered & (cnt > 0)
        if not grow.any():
            break
        values[grow] = acc[grow] / cnt[grow][:, None]
        covered |= grow
    return values


def encode_normals(n_high: np.ndarray, tangent: np.ndarray, bitangent: np.ndarray,
                   normal: np.ndarray) -> np.ndarray:
    """Tangent-space normal map colours (0..1) that decode back to ``n_high``.

    The decoder (three.js, Blender's Normal Map node) computes
    normalize(T * x + B * y + N * z) with T, B, N the normalized interpolated
    frame, so the colour is the solution of that 3x3 system, renormalized.
    """
    frame = np.stack([unit(tangent), unit(bitangent), unit(normal)], axis=-1)
    # a degenerate frame (zero-area face, collapsed tangent) keeps the mesh normal
    ok = np.abs(np.linalg.det(frame)) > 1e-4
    m = np.tile(np.array([0.0, 0.0, 1.0]), (len(n_high), 1))
    if ok.any():
        m[ok] = np.linalg.solve(frame[ok], n_high[ok][..., None])[..., 0]
    m = unit(m)
    m[:, 2] = np.maximum(m[:, 2], 0.05)
    return 0.5 + 0.5 * unit(m)


def downsample(values: np.ndarray, factor: int) -> np.ndarray:
    h, w, k = values.shape
    return values.reshape(h // factor, factor, w // factor, factor, k).mean(axis=(1, 3))


def bilinear(image: np.ndarray, uv: np.ndarray) -> np.ndarray:
    """Sample an (h, w, k) array at uv in 0..1 (row 0 at v = 0), clamped at the edges."""
    h, w, _ = image.shape
    x = np.clip(uv[:, 0] * w - 0.5, 0.0, w - 1.0)
    y = np.clip(uv[:, 1] * h - 0.5, 0.0, h - 1.0)
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    x1, y1 = np.minimum(x0 + 1, w - 1), np.minimum(y0 + 1, h - 1)
    fx, fy = (x - x0)[:, None], (y - y0)[:, None]
    top = image[y0, x0] * (1 - fx) + image[y0, x1] * fx
    bottom = image[y1, x0] * (1 - fx) + image[y1, x1] * fx
    return top * (1 - fy) + bottom * fy


def srgb_encode(linear: np.ndarray) -> np.ndarray:
    c = np.clip(linear, 0.0, 1.0)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(c, 1.0 / 2.4) - 0.055)


def save_image(name: str, rgb: np.ndarray, path: Path, color: bool) -> bpy.types.Image:
    """Write an (h, w, 3) array to ``path`` as PNG and return the file-backed image.

    ``color`` arrays are linear colour and get the sRGB transfer; others
    (normals, ORM) are stored as they are and tagged Non-Color.
    """
    h, w, _ = rgb.shape
    data = srgb_encode(rgb) if color else np.clip(rgb, 0.0, 1.0)
    rgba = np.concatenate([data, np.ones((h, w, 1))], axis=2).astype(np.float32)
    old = bpy.data.images.get(name)
    if old is not None:
        bpy.data.images.remove(old)
    img = bpy.data.images.new(name, w, h, alpha=False, float_buffer=False)
    img.colorspace_settings.name = "sRGB" if color else "Non-Color"
    img.pixels.foreach_set(rgba.ravel())
    path.parent.mkdir(parents=True, exist_ok=True)
    img.filepath_raw = str(path)
    img.file_format = "PNG"
    img.save()
    img.source = "FILE"
    img.reload()
    return img
