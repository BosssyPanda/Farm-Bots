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
