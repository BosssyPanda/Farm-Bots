"""Blender mesh helpers: numpy arrays in, Blender objects out."""
import bpy
import numpy as np

from . import sdf


def to_mesh(name: str, verts: np.ndarray, faces: np.ndarray) -> bpy.types.Mesh:
    """Mesh from (N, 3) vertices and an (M, k) array of faces with k corners each."""
    verts = np.asarray(verts, dtype=np.float32)
    faces = np.asarray(faces, dtype=np.int32)
    corners = faces.shape[1]
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(verts))
    me.vertices.foreach_set("co", verts.ravel())
    me.loops.add(faces.size)
    me.loops.foreach_set("vertex_index", faces.ravel())
    me.polygons.add(len(faces))
    me.polygons.foreach_set("loop_start", np.arange(0, faces.size, corners, dtype=np.int32))
    me.update(calc_edges=True)
    if me.validate(verbose=False):
        print(f"meshing: {name} needed validation fixes")
    return me


def polygons_mesh(name: str, verts: np.ndarray, polys: list, loop_uvs: np.ndarray | None = None) -> bpy.types.Mesh:
    """Mesh from vertices and polygons of any size. ``loop_uvs`` holds one (u, v) row
    per polygon corner, in polygon order, and becomes the UV map "UVMap"."""
    verts = np.asarray(verts, dtype=np.float32)
    sizes = np.array([len(p) for p in polys], dtype=np.int32)
    loops = np.concatenate([np.asarray(p, dtype=np.int32) for p in polys])
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(verts))
    me.vertices.foreach_set("co", verts.ravel())
    me.loops.add(len(loops))
    me.loops.foreach_set("vertex_index", loops)
    me.polygons.add(len(polys))
    me.polygons.foreach_set("loop_start", np.concatenate([[0], np.cumsum(sizes)[:-1]]).astype(np.int32))
    me.update(calc_edges=True)
    if loop_uvs is not None:
        uv = me.uv_layers.new(name="UVMap")
        uv.data.foreach_set("uv", np.asarray(loop_uvs, dtype=np.float32).ravel())
    if me.validate(verbose=False):
        raise ValueError(f"meshing: {name} has invalid polygons")
    return me


def mesh_polygons(me: bpy.types.Mesh) -> list:
    """Each polygon's vertex indices, in polygon order."""
    loop_vert = np.empty(len(me.loops), dtype=np.int64)
    me.loops.foreach_get("vertex_index", loop_vert)
    starts = np.empty(len(me.polygons), dtype=np.int64)
    totals = np.empty(len(me.polygons), dtype=np.int64)
    me.polygons.foreach_get("loop_start", starts)
    me.polygons.foreach_get("loop_total", totals)
    return [loop_vert[s:s + t] for s, t in zip(starts, totals)]


def loop_uvs(me: bpy.types.Mesh, name: str = "UVMap") -> np.ndarray:
    """UVs of every polygon corner, in polygon order (the order ``polygons_mesh`` takes)."""
    uv = np.empty(len(me.loops) * 2, dtype=np.float32)
    me.uv_layers[name].data.foreach_get("uv", uv)
    uv = uv.reshape(-1, 2)
    starts = np.empty(len(me.polygons), dtype=np.int64)
    totals = np.empty(len(me.polygons), dtype=np.int64)
    me.polygons.foreach_get("loop_start", starts)
    me.polygons.foreach_get("loop_total", totals)
    return np.concatenate([uv[s:s + t] for s, t in zip(starts, totals)])


def sharp_pairs(me: bpy.types.Mesh) -> np.ndarray:
    """Vertex index pairs of the edges marked sharp, (k, 2)."""
    attr = me.attributes.get("sharp_edge")
    if attr is None or len(me.edges) == 0:
        return np.zeros((0, 2), dtype=np.int64)
    flags = np.zeros(len(me.edges), dtype=bool)
    attr.data.foreach_get("value", flags)
    ev = np.empty(len(me.edges) * 2, dtype=np.int64)
    me.edges.foreach_get("vertices", ev)
    return ev.reshape(-1, 2)[flags]


def mark_sharp(me: bpy.types.Mesh, pairs: np.ndarray) -> None:
    """Mark the edges between the given vertex pairs sharp."""
    if len(pairs) == 0:
        return
    ev = np.empty(len(me.edges) * 2, dtype=np.int64)
    me.edges.foreach_get("vertices", ev)
    lookup = {(min(a, b), max(a, b)): i for i, (a, b) in enumerate(ev.reshape(-1, 2).tolist())}
    flags = np.zeros(len(me.edges), dtype=bool)
    for a, b in np.asarray(pairs).tolist():
        flags[lookup[(min(a, b), max(a, b))]] = True
    attr = me.attributes.get("sharp_edge") or me.attributes.new("sharp_edge", "BOOLEAN", "EDGE")
    attr.data.foreach_set("value", flags)


def join(name: str, objs: list) -> bpy.types.Object:
    """One object from ``objs`` in the given order: world-space vertices, polygons,
    UVMap, smooth flags, sharp edges and the first object's material. The sources
    are removed."""
    verts, polys, uvs, smooth, sharp, offset = [], [], [], [], [], 0
    for obj in objs:
        me = obj.data
        mw = np.array(obj.matrix_world)
        verts.append(vertices(me) @ mw[:3, :3].T + mw[:3, 3])
        polys += [p + offset for p in mesh_polygons(me)]
        uvs.append(loop_uvs(me))
        flags = np.empty(len(me.polygons), dtype=bool)
        me.polygons.foreach_get("use_smooth", flags)
        smooth.append(flags)
        sharp.append(sharp_pairs(me) + offset)
        offset += len(me.vertices)
    me = polygons_mesh(name, np.concatenate(verts), polys, np.concatenate(uvs))
    me.polygons.foreach_set("use_smooth", np.concatenate(smooth))
    mark_sharp(me, np.concatenate(sharp))
    me.update()
    joined = new_object(name, me)
    joined.data.materials.append(objs[0].data.materials[0])
    for obj in objs:
        old = obj.data
        bpy.data.objects.remove(obj, do_unlink=True)
        if old.users == 0:
            bpy.data.meshes.remove(old)
    return joined


def link(obj: bpy.types.Object, collection: bpy.types.Collection | None = None) -> bpy.types.Object:
    (collection or bpy.context.scene.collection).objects.link(obj)
    return obj


def new_object(name: str, me: bpy.types.Mesh, collection=None) -> bpy.types.Object:
    return link(bpy.data.objects.new(name, me), collection)


def vertices(me: bpy.types.Mesh) -> np.ndarray:
    co = np.empty(len(me.vertices) * 3, dtype=np.float32)
    me.vertices.foreach_get("co", co)
    return co.reshape(-1, 3).astype(np.float64)


def set_vertices(me: bpy.types.Mesh, co: np.ndarray) -> None:
    me.vertices.foreach_set("co", np.asarray(co, dtype=np.float32).ravel())
    me.update()


def shade_smooth(me: bpy.types.Mesh) -> None:
    me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), dtype=bool))
    me.update()


def uv_sphere(name: str, radius: float, segments: int, rings: int) -> bpy.types.Mesh:
    """Smooth-shaded UV sphere around the origin, poles on Z, with a UV map."""
    import bmesh

    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=rings, radius=radius, calc_uvs=True)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    shade_smooth(me)
    return me


BOX_FACES = np.array([[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]])


def box(name: str, center, half, rot: np.ndarray | None = None) -> bpy.types.Mesh:
    """Flat-shaded box; ``rot`` turns its local axes into world axes."""
    signs = np.array([(x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], dtype=np.float64)
    local = signs * np.asarray(half, dtype=np.float64)
    world = local if rot is None else local @ np.asarray(rot).T
    return to_mesh(name, world + np.asarray(center, dtype=np.float64), BOX_FACES)


def point_attribute(me: bpy.types.Mesh, name: str, values: np.ndarray) -> None:
    attr = me.attributes.get(name) or me.attributes.new(name, "FLOAT", "POINT")
    attr.data.foreach_set("value", np.asarray(values, dtype=np.float32))


def sdf_mesh(name: str, f, bmin, bmax, voxel: float, project_iters: int = 4) -> bpy.types.Mesh:
    """Smooth-shaded quad mesh of the zero set of f, snapped onto the exact surface."""
    pts, quads = sdf.isosurface(f, bmin, bmax, voxel)
    pts = sdf.project(f, pts, iters=project_iters)
    me = to_mesh(name, pts, quads)
    shade_smooth(me)
    return me


def keep_faces(me: bpy.types.Mesh, keep: np.ndarray) -> None:
    """Delete every face whose entry in ``keep`` is False, then loose vertices."""
    import bmesh

    bm = bmesh.new()
    bm.from_mesh(me)
    bm.faces.ensure_lookup_table()
    doomed = [bm.faces[i] for i in np.flatnonzero(~np.asarray(keep, dtype=bool))]
    bmesh.ops.delete(bm, geom=doomed, context="FACES")
    loose = [v for v in bm.verts if not v.link_faces]
    bmesh.ops.delete(bm, geom=loose, context="VERTS")
    bm.to_mesh(me)
    bm.free()
    me.update()


def face_centers(me: bpy.types.Mesh) -> np.ndarray:
    c = np.empty(len(me.polygons) * 3, dtype=np.float32)
    me.polygons.foreach_get("center", c)
    return c.reshape(-1, 3).astype(np.float64)


def decimate(obj: bpy.types.Object, ratio: float) -> None:
    """Collapse-decimate in place and apply (keeps the result smooth-shaded)."""
    mod = obj.modifiers.new("Decimate", "DECIMATE")
    mod.decimate_type = "COLLAPSE"
    mod.ratio = ratio
    apply_modifiers(obj)


def apply_modifiers(obj: bpy.types.Object) -> None:
    depsgraph = bpy.context.evaluated_depsgraph_get()
    evaluated = obj.evaluated_get(depsgraph)
    me = bpy.data.meshes.new_from_object(evaluated, preserve_all_data_layers=True, depsgraph=depsgraph)
    old = obj.data
    obj.modifiers.clear()
    obj.data = me
    me.name = old.name
    bpy.data.meshes.remove(old)


def triangle_count(obj: bpy.types.Object) -> int:
    depsgraph = bpy.context.evaluated_depsgraph_get()
    me = obj.evaluated_get(depsgraph).to_mesh()
    me.calc_loop_triangles()
    n = len(me.loop_triangles)
    obj.evaluated_get(depsgraph).to_mesh_clear()
    return n
