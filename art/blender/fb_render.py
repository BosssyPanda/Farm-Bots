"""Review renders for scripted assets (AGENTS.md section 6.7, approval gates).

Usage (headless, from the repo root):
  blender -b --factory-startup --python-exit-code 1 -P art/blender/fb_render.py -- \
      --asset bossy --mode turntable --out art/review/bossy/v2-r1

Modes:
  preview      four 800x800 views (front, 3/4, side, back) for quick iteration
  turntable    eight 1920x1080 views, 45 degrees apart, model rotating under fixed lights
  closeup      head close-ups at 800x800 (front, 3/4) for face and hat review
  ingame       one 1920x1080 frame through the game camera (FOV 30 degrees, looking
               north, sun behind from the north-west at 20 degrees), Bossy ~100 px tall
  expressions  rest face and the 9 morphs, front, 384x540 tiles under the turntable
               lights, plus one labelled 1920x1080 sheet (game build only)
  poses        the 4 review poses (bossy/poses.py) at 1920x1080 through the turntable
               camera, plus one labelled 2x2 sheet (game build only)

--build game renders the low-poly, textured, rigged game model instead of the dense
review meshes. --save-blend keeps that build; --blend renders a kept build without
rebuilding (pose and face iteration only: review renders come from a fresh build).
"""
import argparse
import math
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

import bpy  # noqa: E402
import numpy as np  # noqa: E402

from lib import scene  # noqa: E402
from lib.palette import Palette  # noqa: E402

TURNTABLE_ANGLES = (0, 45, 90, 135, 180, 225, 270, 315)
PREVIEW_ANGLES = {"front": 0, "three_quarter": 35, "side": 90, "back": 180}
CLOSEUP_ANGLES = {"front": 0, "three_quarter": 35}
EXPRESSION_TILE = (384, 540)       # 5 x 2 tiles fill a 1920x1080 sheet
EXPRESSION_COLUMNS = 5
POSE_ANGLE = 35                    # degrees, the preview's three-quarter view
LABEL_PX = {"expressions": 24, "poses": 44}


def parse_args() -> argparse.Namespace:
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    p = argparse.ArgumentParser(prog="fb_render")
    p.add_argument("--asset", default="bossy", choices=["bossy"])
    p.add_argument("--mode", required=True,
                   choices=["preview", "closeup", "turntable", "ingame", "expressions", "poses"])
    p.add_argument("--out", required=True, help="output folder")
    p.add_argument("--samples", type=int, default=64)
    p.add_argument("--voxel", type=float, default=None, help="override the build voxel size (m)")
    p.add_argument("--parts", default="all", help="comma list of parts to build (debug)")
    p.add_argument("--hat", default=None, help="hard-hat variant (see bossy/kit.py HAT)")
    p.add_argument("--build", default="review", choices=["review", "game"],
                   help="review: dense review meshes; game: the low-poly textured rigged game model")
    p.add_argument("--save-blend", default=None, help="save the built scene to this .blend")
    p.add_argument("--blend", default=None, help="render a .blend kept by --save-blend instead of building")
    return p.parse_args(argv)


def build_asset(args: argparse.Namespace, pal: Palette) -> bpy.types.Object:
    if args.build == "game":
        from bossy import game

        return game.build(pal, rigged=True).root

    from bossy import assemble

    parts = None if args.parts == "all" else set(args.parts.split(","))
    return assemble.build(pal, parts=parts, voxel=args.voxel, hat_style=args.hat)


def plinth(pal: Palette) -> bpy.types.Object:
    from lib import materials

    bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=0.78, depth=0.08, location=(0, 0, -0.04))
    obj = bpy.context.active_object
    obj.name = "REVIEW_Plinth"
    obj.data.materials.append(materials.standard("M_ReviewGrass", pal["plan.grass"], roughness=0.9))
    return obj


def studio(pal: Palette) -> None:
    """Turntable lighting: golden-hour sun from camera-front-left, sky fill, warm rim."""
    scene.golden_hour_world(pal, strength=0.8, backdrop=True)
    scene.sun(pal, azimuth_deg=218.0, elevation_deg=20.0, strength=3.4, angle_deg=2.0)
    scene.area_light("LGT_Rim", pal["plan.sun"], 260.0, (1.6, 2.4, 1.9), (0.0, 0.0, 0.8), size=1.6)


def stamp(label: str | None, size: int = 24) -> None:
    """Burn ``label`` into the next renders (Blender's metadata stamp note), or stop."""
    rd = bpy.context.scene.render
    for prop in rd.bl_rna.properties:
        if prop.identifier.startswith("use_stamp_"):
            setattr(rd, prop.identifier, False)
    rd.use_stamp = label is not None
    if label is not None:
        rd.use_stamp_note = True
        rd.stamp_note_text = label
        rd.stamp_font_size = size
        rd.stamp_foreground = (1.0, 1.0, 1.0, 1.0)
        rd.stamp_background = (0.09, 0.08, 0.07, 0.8)


def sheet(paths: list, columns: int, tile: tuple, out: Path, shrink: int = 1) -> None:
    """Lay rendered PNGs out row by row, top-left first, each shrunk ``shrink`` times."""
    w, h = tile
    rows = math.ceil(len(paths) / columns)
    canvas = np.ones((rows * h, columns * w, 4), dtype=np.float32)
    for i, path in enumerate(paths):
        img = bpy.data.images.load(str(path))
        px = np.empty(img.size[0] * img.size[1] * 4, dtype=np.float32)
        img.pixels.foreach_get(px)
        px = px.reshape(img.size[1], img.size[0], 4)
        if px.shape[:2] != (h * shrink, w * shrink):
            raise ValueError(f"fb_render: {path.name} is {img.size[0]}x{img.size[1]}, the sheet "
                             f"expects {w * shrink}x{h * shrink}")
        px = px.reshape(h, shrink, w, shrink, 4).mean(axis=(1, 3))
        r, c = divmod(i, columns)
        y0 = (rows - 1 - r) * h                 # image rows start at the bottom
        canvas[y0:y0 + h, c * w:(c + 1) * w] = px
        bpy.data.images.remove(img)
    img = bpy.data.images.new("REVIEW_Sheet", columns * w, rows * h, alpha=False)
    img.pixels.foreach_set(canvas.ravel())
    img.filepath_raw = str(out)
    img.file_format = "PNG"
    img.save()
    print(f"fb_render: sheet {out.name}")


def rig_of(root: bpy.types.Object) -> bpy.types.Object:
    if root.type != "ARMATURE":
        raise ValueError("fb_render: expressions and poses need the rigged game build (--build game)")
    return root


def turntable(args: argparse.Namespace, pal: Palette, root: bpy.types.Object, out: Path) -> None:
    scene.render_settings(1920, 1080, args.samples)
    studio(pal)
    plinth(pal).parent = root
    scene.camera("CAM_Turntable", (0.0, -7.2, 0.78), (0.0, 0.0, 0.66), lens_mm=85.0)
    for angle in TURNTABLE_ANGLES:
        root.rotation_euler = (0.0, 0.0, math.radians(angle))
        t = time.time()
        scene.render(str(out / f"bossy_turntable_{angle:03d}.png"))
        print(f"fb_render: turntable {angle:03d} in {time.time() - t:.1f} s")


def preview(args: argparse.Namespace, pal: Palette, root: bpy.types.Object, out: Path) -> None:
    scene.render_settings(800, 800, min(args.samples, 24))
    studio(pal)
    plinth(pal).parent = root
    scene.camera("CAM_Preview", (0.0, -4.1, 0.74), (0.0, 0.0, 0.64), lens_mm=85.0)
    for name, angle in PREVIEW_ANGLES.items():
        root.rotation_euler = (0.0, 0.0, math.radians(angle))
        scene.render(str(out / f"preview_{name}.png"))


def closeup(args: argparse.Namespace, pal: Palette, root: bpy.types.Object, out: Path) -> None:
    scene.render_settings(800, 800, args.samples)
    studio(pal)
    scene.camera("CAM_Closeup", (0.0, -1.9, 1.08), (0.0, 0.0, 1.02), lens_mm=85.0)
    for name, angle in CLOSEUP_ANGLES.items():
        root.rotation_euler = (0.0, 0.0, math.radians(angle))
        scene.render(str(out / f"closeup_{name}.png"))


def ingame(args: argparse.Namespace, pal: Palette, root: bpy.types.Object, out: Path) -> None:
    """Game camera: vertical FOV 30 degrees, looking north (+Y), tilted 45 degrees down.

    Distance 23.5 m puts Bossy at about 100 px tall in a 1080 px tall frame.
    Sun from the north-west behind the field at 20 degrees elevation (AGENTS.md 6.1).
    """
    from lib import materials

    scene.render_settings(1920, 1080, args.samples)
    scene.golden_hour_world(pal, strength=0.6, backdrop=True)
    scene.sun(pal, azimuth_deg=315.0, elevation_deg=20.0, strength=3.0, angle_deg=1.5)
    bpy.ops.mesh.primitive_plane_add(size=60.0, location=(0, 0, 0))
    ground = bpy.context.active_object
    ground.name = "REVIEW_Ground"
    ground.data.materials.append(materials.standard("M_ReviewGrass", pal["plan.grass"], roughness=0.95))
    soil = materials.standard("M_ReviewSoil", pal["plan.soil"], roughness=0.95)
    wheat = materials.standard("M_ReviewWheat", pal["plan.wheat"], roughness=0.8)
    for ix in range(-3, 4):
        for iy in range(-1, 3):
            crop = iy >= 0                 # ripe-wheat stand-ins from Bossy's heels back, 0.5 m tall
            height = 0.25 if crop else 0.03
            bpy.ops.mesh.primitive_cube_add(size=1.0, location=(ix * 1.0, iy * 1.0 + 0.5, height))
            tile = bpy.context.active_object
            tile.scale = (0.46, 0.46, height)
            tile.name = f"REVIEW_Tile_{ix}_{iy}"
            tile.data.materials.append(wheat if crop else soil)
    root.location = (0.0, 0.0, 0.015)
    root.rotation_euler = (0.0, 0.0, math.radians(-20.0))
    tilt = math.radians(45.0)
    dist = 23.5
    target = (0.0, 0.0, 0.6)
    cam_loc = (0.0, -dist * math.cos(tilt), 0.6 + dist * math.sin(tilt))
    scene.camera_fov("CAM_Game", cam_loc, target, vertical_fov_deg=30.0)
    scene.render(str(out / "bossy_ingame_100px.png"))


def expressions(args: argparse.Namespace, pal: Palette, root: bpy.types.Object, out: Path) -> None:
    """The rest face and each morph at full weight: head and shoulders, 0.46 x 0.65 m frames."""
    from bossy import poses
    from bossy.morphs import MORPH_NAMES

    poses.reset(rig_of(root))
    scene.render_settings(*EXPRESSION_TILE, args.samples)
    studio(pal)
    scene.camera("CAM_Face", (0.0, -1.9, 1.02), (0.0, 0.0, 1.0), lens_mm=105.0)
    root.rotation_euler = (0.0, 0.0, 0.0)
    tiles = []
    for name in ("Rest", *MORPH_NAMES):
        poses.set_morphs({} if name == "Rest" else {name: 1.0})
        stamp(name, LABEL_PX["expressions"])
        path = out / f"bossy_face_{name.replace('.', '_')}.png"
        scene.render(str(path))
        tiles.append(path)
    stamp(None)
    poses.set_morphs({})
    sheet(tiles, EXPRESSION_COLUMNS, EXPRESSION_TILE, out / "bossy_expressions.png")


def pose_sheet(args: argparse.Namespace, pal: Palette, root: bpy.types.Object, out: Path) -> None:
    from bossy import poses

    arm = rig_of(root)
    scene.render_settings(1920, 1080, args.samples)
    studio(pal)
    plinth(pal).parent = root
    scene.camera("CAM_Turntable", (0.0, -7.2, 0.78), (0.0, 0.0, 0.66), lens_mm=85.0)
    root.rotation_euler = (0.0, 0.0, math.radians(POSE_ANGLE))
    tiles = []
    for name in poses.POSES:
        poses.apply(arm, name)
        stamp(name, LABEL_PX["poses"])
        path = out / f"bossy_pose_{name.lower()}.png"
        t = time.time()
        scene.render(str(path))
        print(f"fb_render: pose {name} in {time.time() - t:.1f} s")
        tiles.append(path)
    stamp(None)
    poses.reset(arm)
    sheet(tiles, 2, (960, 540), out / "bossy_poses.png", shrink=2)


def main() -> None:
    args = parse_args()
    out = Path(args.out).resolve()
    out.mkdir(parents=True, exist_ok=True)
    pal = Palette()
    t = time.time()
    if args.blend:
        bpy.ops.wm.open_mainfile(filepath=str(Path(args.blend).resolve()))
        root = bpy.data.objects["RIG_Bossy"]
        print(f"fb_render: loaded {args.blend}")
    else:
        scene.reset()
        root = build_asset(args, pal)
        print(f"fb_render: built {args.asset} in {time.time() - t:.1f} s")
    if args.save_blend:
        bpy.ops.wm.save_as_mainfile(filepath=str(Path(args.save_blend).resolve()))
    modes = {"preview": preview, "closeup": closeup, "turntable": turntable, "ingame": ingame,
             "expressions": expressions, "poses": pose_sheet}
    modes[args.mode](args, pal, root, out)


if __name__ == "__main__":   # island_render.py imports sheet() and stamp()
    main()
