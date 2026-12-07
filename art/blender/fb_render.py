"""Review renders for scripted assets (AGENTS.md section 6.7, approval gates).

Usage (headless, from the repo root):
  blender -b --factory-startup --python-exit-code 1 -P art/blender/fb_render.py -- \
      --asset bossy --mode turntable --out art/review/bossy/v2-r1

Modes:
  preview    four 800x800 views (front, 3/4, side, back) for quick iteration
  turntable  eight 1920x1080 views, 45 degrees apart, model rotating under fixed lights
  closeup    head close-ups at 800x800 (front, 3/4) for face and hat review
  ingame     one 1920x1080 frame through the game camera (FOV 30 degrees, looking
             north, sun behind from the north-west at 20 degrees), Bossy ~100 px tall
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

from lib import scene  # noqa: E402
from lib.palette import Palette  # noqa: E402

TURNTABLE_ANGLES = (0, 45, 90, 135, 180, 225, 270, 315)
PREVIEW_ANGLES = {"front": 0, "three_quarter": 35, "side": 90, "back": 180}
CLOSEUP_ANGLES = {"front": 0, "three_quarter": 35}


def parse_args() -> argparse.Namespace:
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    p = argparse.ArgumentParser(prog="fb_render")
    p.add_argument("--asset", default="bossy", choices=["bossy"])
    p.add_argument("--mode", required=True, choices=["preview", "closeup", "turntable", "ingame"])
    p.add_argument("--out", required=True, help="output folder")
    p.add_argument("--samples", type=int, default=64)
    p.add_argument("--voxel", type=float, default=None, help="override the build voxel size (m)")
    p.add_argument("--parts", default="all", help="comma list of parts to build (debug)")
    p.add_argument("--hat", default=None, help="hard-hat variant (see bossy/kit.py HAT)")
    return p.parse_args(argv)


def build_asset(args: argparse.Namespace, pal: Palette) -> bpy.types.Object:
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


def main() -> None:
    args = parse_args()
    out = Path(args.out).resolve()
    out.mkdir(parents=True, exist_ok=True)
    pal = Palette()
    scene.reset()
    t = time.time()
    root = build_asset(args, pal)
    print(f"fb_render: built {args.asset} in {time.time() - t:.1f} s")
    {"preview": preview, "closeup": closeup, "turntable": turntable, "ingame": ingame}[args.mode](args, pal, root, out)


main()
