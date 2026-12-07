"""Scripted UV layout: per-part unwraps, texel-density weights, one shared atlas.

Each part is unwrapped on its own, scaled so one UV unit is one meter times
its texel weight, then every part is packed into the 0..1 square of a single
atlas. Blender's unwrap and packing operators do the work with every
parameter fixed here, so the layout is the same on every run. ``overlaps``
is the check that no two triangles share a texel.
"""
import math

import bmesh
import bpy
import numpy as np

UV_NAME = "UVMap"
ANGLE_LIMIT = 66.0             # smart-project island angle, degrees
UNWRAP_METHOD = "MINIMUM_STRETCH"   # per-island unwrap after smart projection (SLIM)
UNWRAP_GAP = 0.004             # islands kept apart while unwrapping, so an overlap left is a fold
FOLD_CUTS = 4                  # rounds of cutting folded faces free before giving up
FOLD_CHECK_SIZE = 2048         # raster of the fold check, finer than the atlas
PACK_MARGIN = 6.0 / 1024.0     # gap between islands, fraction of the atlas (6 texels at 1024)


def select_only(objs: list, active: bpy.types.Object | None) -> None:
    for obj in bpy.context.view_layer.objects:
        obj.select_set(False)
    for obj in objs:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = active


def ensure_uv(me: bpy.types.Mesh) -> None:
    if UV_NAME not in me.uv_layers:
        me.uv_layers.new(name=UV_NAME)
    me.uv_layers.active = me.uv_layers[UV_NAME]


def smart_unwrap(obj: bpy.types.Object, angle_deg: float = ANGLE_LIMIT) -> None:
    """Islands from smart projection, each unwrapped again by minimum stretch (SLIM).

    Smart projection flattens an island along one direction, so where one
    part of the island sits in front of another (Bossy's shin before the
    crotch) both land on the same UVs: 2,579 shared texels on the body on
    2026-12-07. SLIM unfolds each island over its own surface instead (14
    shared texels left, against 117 for angle-based); the faces of a fold it
    leaves at a saddle are cut free with seams and unwrapped again.
    """
    me = obj.data
    ensure_uv(me)
    select_only([obj], obj)
    bpy.context.scene.tool_settings.use_uv_select_sync = True
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(angle_deg), island_margin=0.0,
                             area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.uv.seams_from_islands(mark_seams=True, mark_sharp=False)
    for cut in range(FOLD_CUTS + 1):
        bpy.ops.uv.unwrap(method=UNWRAP_METHOD, fill_holes=True, correct_aspect=True,
                          margin_method="FRACTION", margin=UNWRAP_GAP)
        bpy.ops.object.mode_set(mode="OBJECT")
        folded = overlapping_polygons(me, FOLD_CHECK_SIZE)
        if not folded:
            return
        if cut == FOLD_CUTS:
            raise ValueError(f"uvmap: {obj.name}: {len(folded)} faces still overlap after {FOLD_CUTS} cuts")
        print(f"uvmap: {obj.name}: cutting {len(folded)} folded faces free")
        mark_seams(me, folded)
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")


def mark_seams(me: bpy.types.Mesh, polygons: set) -> None:
    """Seams around every listed polygon (object mode)."""
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.faces.ensure_lookup_table()
    for i in polygons:
        for e in bm.faces[i].edges:
            e.seam = True
    bm.to_mesh(me)
    bm.free()
    me.update()


def _loop_uvs(me: bpy.types.Mesh) -> np.ndarray:
    uv = np.empty(len(me.loops) * 2, dtype=np.float32)
    me.uv_layers[UV_NAME].data.foreach_get("uv", uv)
    return uv.reshape(-1, 2).astype(np.float64)


def areas(me: bpy.types.Mesh) -> tuple:
    """(3D area, UV area) of every polygon."""
    a3 = np.empty(len(me.polygons), dtype=np.float32)
    me.polygons.foreach_get("area", a3)
    starts = np.empty(len(me.polygons), dtype=np.int64)
    totals = np.empty(len(me.polygons), dtype=np.int64)
    me.polygons.foreach_get("loop_start", starts)
    me.polygons.foreach_get("loop_total", totals)
    uv = _loop_uvs(me)
    poly_of_loop = np.empty(len(me.loops), dtype=np.int64)
    nxt = np.arange(len(me.loops)) + 1
    for i, (s, t) in enumerate(zip(starts, totals)):
        poly_of_loop[s:s + t] = i
        nxt[s + t - 1] = s
    cross = uv[:, 0] * uv[nxt, 1] - uv[nxt, 0] * uv[:, 1]
    auv = 0.5 * np.abs(np.bincount(poly_of_loop, weights=cross, minlength=len(me.polygons)))
    return a3.astype(np.float64), auv


def set_density(obj: bpy.types.Object, weight: float) -> None:
    """Scale the UVs so UV area = 3D area x weight^2 (one UV unit = 1 m / weight)."""
    me = obj.data
    a3, auv = areas(me)
    if auv.sum() <= 0.0:
        raise ValueError(f"uvmap: {obj.name} has no UV area")
    k = math.sqrt(a3.sum() / auv.sum()) * weight
    uv = _loop_uvs(me) * k
    me.uv_layers[UV_NAME].data.foreach_set("uv", uv.astype(np.float32).ravel())


def pack(objs: list, margin: float = PACK_MARGIN) -> None:
    """Pack every island of ``objs`` together into the 0..1 square, keeping relative scale."""
    select_only(objs, objs[0])
    bpy.context.scene.tool_settings.use_uv_select_sync = True
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(udim_source="CLOSEST_UDIM", rotate=True, rotate_method="ANY", scale=True,
                            merge_overlap=False, margin_method="FRACTION", margin=margin,
                            pin=False, shape_method="CONCAVE")
    bpy.ops.object.mode_set(mode="OBJECT")
    select_only([], None)
    for obj in objs:
        uv = _loop_uvs(obj.data)
        if uv.min() < -1e-4 or uv.max() > 1.0 + 1e-4:
            raise ValueError(f"uvmap: {obj.name} packed outside the 0..1 square")


def _uv_triangles(me: bpy.types.Mesh) -> tuple:
    """UV corners (n, 3, 2) of every loop triangle and the polygon each belongs to."""
    me.calc_loop_triangles()
    tri_loops = np.empty(len(me.loop_triangles) * 3, dtype=np.int64)
    me.loop_triangles.foreach_get("loops", tri_loops)
    polygon = np.empty(len(me.loop_triangles), dtype=np.int64)
    me.loop_triangles.foreach_get("polygon_index", polygon)
    return _loop_uvs(me)[tri_loops].reshape(-1, 3, 2), polygon


def _inside(tri: np.ndarray, size: int, eps: float) -> tuple:
    """(rows, columns) of the texel centers strictly inside a UV triangle.

    Centers on an edge count for neither side (barycentrics must exceed
    ``eps``), so triangles that only share an edge never overlap.
    """
    a, b, c = tri * size - 0.5
    x0, y0 = np.maximum(np.floor(np.minimum(np.minimum(a, b), c)).astype(int), 0)
    x1, y1 = np.minimum(np.ceil(np.maximum(np.maximum(a, b), c)).astype(int), size - 1)
    den = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
    if x1 < x0 or y1 < y0 or abs(den) < 1e-12:
        return np.zeros(0, dtype=int), np.zeros(0, dtype=int)
    xs, ys = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
    l1 = ((xs - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (ys - a[1])) / den
    l2 = ((b[0] - a[0]) * (ys - a[1]) - (xs - a[0]) * (b[1] - a[1])) / den
    inside = (l1 > eps) & (l2 > eps) & (1.0 - l1 - l2 > eps)
    return ys[inside], xs[inside]


def overlaps(objs: list, size: int, eps: float = 1e-4) -> int:
    """Texels of a ``size`` atlas whose center lies inside two or more UV triangles of ``objs``."""
    count = np.zeros((size, size), dtype=np.int32)
    for obj in objs:
        for tri in _uv_triangles(obj.data)[0]:
            ys, xs = _inside(tri, size, eps)
            count[ys, xs] += 1
    return int((count > 1).sum())


def overlapping_polygons(me: bpy.types.Mesh, size: int, eps: float = 1e-4) -> set:
    """Polygons with a UV triangle that shares a texel center with another triangle."""
    tris, polygon = _uv_triangles(me)
    owner = -np.ones((size, size), dtype=np.int64)
    out = set()
    for t, tri in enumerate(tris):
        ys, xs = _inside(tri, size, eps)
        prev = owner[ys, xs]
        hit = prev >= 0
        if hit.any():
            out.add(int(polygon[t]))
            out.update(int(p) for p in polygon[prev[hit]])
        owner[ys, xs] = t
    return out


def texel_size(obj: bpy.types.Object, size: int) -> float:
    """Average surface size of one texel on ``obj`` in meters, for an atlas of ``size``."""
    a3, auv = areas(obj.data)
    return math.sqrt(a3.sum() / (auv.sum() * size * size))
