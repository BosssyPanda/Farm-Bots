"""Review renders of the island kits and the map through the game camera. Not a build input.

Usage (headless, from the repo root):
  blender -b --factory-startup --threads 4 --python-exit-code 1 -P art/blender/island_render.py -- \
      --out art/review/islands [--only home-farm,market-town] [--map]

Writes one 640 x 480 PNG per island and sheet_raw.png, the 3-wide sheet in unlock order
(top row first); --map adds the archipelago from above. The camera is play's Home view
(vertical FOV 30 degrees, looking north, tilted 50 degrees) pulled back to hold the whole
island, under the sun from the north-west at 20 degrees (AGENTS.md 6.1 and 6.6). Also
reports any geometry standing inside a kit's 12 x 8 field, where play draws the crops.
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

from fb_render import sheet, stamp  # noqa: E402
from lib import kit as K, scene  # noqa: E402
from lib.palette import Palette  # noqa: E402

NAMES = {"home-farm": "Home Farm", "market-town": "Market Town", "harbor-warehouse": "Harbor Warehouse",
         "clockwork-workshop": "Clockwork Workshop", "archive-tower": "Archive Tower",
         "signal-lighthouse": "Signal Lighthouse", "windmill-works": "Windmill Works",
         "hedge-maze": "Hedge Maze", "observatory": "Observatory"}   # unlock order
TILE = (640, 480)
COLUMNS = 3
FOV_DEG, TILT_DEG = 30.0, 50.0
ISLAND_TARGET, ISLAND_DISTANCE_M = (0.0, 0.0, -1.0), 44.0
MAP_TARGET, MAP_DISTANCE_M = (0.0, 46.0, 0.0), 190.0    # the arc is north of Home Farm (+Y)
FIELD_CLEAR_M = 0.06        # nothing but the field's 0.02 m bed stands this high inside the tiles
FIELD_MARGIN_M = 0.07       # skips the edging and the "0,0" stake on the boundary


def parse_args() -> argparse.Namespace:
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    p = argparse.ArgumentParser(prog="island_render")
    p.add_argument("--out", required=True, help="output folder")
    p.add_argument("--only", default=",".join(NAMES), help="comma list of island ids")
    p.add_argument("--map", action="store_true", help="also render the archipelago map")
    p.add_argument("--samples", type=int, default=24)
    return p.parse_args(argv)


def field_intrusions(root: bpy.types.Object) -> dict:
    """Mesh name -> highest point standing inside the field, COL_ proxies aside."""
    bpy.context.view_layer.update()
    hits: dict = {}
    for obj in root.children_recursive:
        if obj.type != "MESH" or obj.name.startswith("COL_"):
            continue
        for vertex in obj.data.vertices:
            x, north, up = obj.matrix_world @ vertex.co
            if (K.FIELD_X + FIELD_MARGIN_M < x < K.FIELD_X + K.TILES_X - FIELD_MARGIN_M
                    and K.FIELD_Z + FIELD_MARGIN_M < -north < K.FIELD_Z + K.TILES_Y - FIELD_MARGIN_M
                    and up > FIELD_CLEAR_M):
                hits[obj.name] = max(hits.get(obj.name, 0.0), round(up, 2))
    return hits


def hide_colliders(root: bpy.types.Object) -> None:
    """COL_ proxies are picking shapes that play never draws."""
    for obj in root.children_recursive:
        if obj.name.startswith("COL_"):
            obj.hide_render = True


def light_and_aim(pal: Palette, target: tuple, distance: float) -> None:
    scene.golden_hour_world(pal, strength=0.6, backdrop=True)
    scene.sun(pal, azimuth_deg=315.0, elevation_deg=20.0, strength=3.0, angle_deg=1.5)
    tilt = math.radians(TILT_DEG)
    eye = (target[0], target[1] - distance * math.cos(tilt), target[2] + distance * math.sin(tilt))
    scene.camera_fov("CAM_Game", eye, target, FOV_DEG)


def main() -> None:
    args = parse_args()
    out = Path(args.out).resolve()
    out.mkdir(parents=True, exist_ok=True)
    wanted = [i for i in args.only.split(",") if i]
    unknown = sorted(set(wanted) - set(NAMES))
    if unknown:
        raise ValueError(f"island_render: unknown island ids {unknown}")
    tiles = []
    for order, island_id in enumerate(NAMES, start=1):
        if island_id not in wanted:
            continue
        t = time.time()
        scene.reset()
        pal = Palette()
        root = K.island_module(island_id).build(pal)
        for name, top in field_intrusions(root).items():
            print(f"island_render: FIELD BLOCKED on {island_id}: {name} reaches {top} m")
        hide_colliders(root)
        light_and_aim(pal, ISLAND_TARGET, ISLAND_DISTANCE_M)
        scene.render_settings(*TILE, args.samples)
        stamp(f"{order}  {NAMES[island_id]}", size=22)
        tiles.append(out / f"{island_id}.png")
        scene.render(str(tiles[-1]))
        print(f"island_render: {island_id} in {time.time() - t:.1f} s")
    if len(tiles) > 1:
        sheet(tiles, COLUMNS, TILE, out / "sheet_raw.png")
    if args.map:
        scene.reset()
        pal = Palette()
        hide_colliders(K.load_module(HERE / "archipelago_proxies" / "kit.py", "asset_archipelago_proxies").build(pal))
        light_and_aim(pal, MAP_TARGET, MAP_DISTANCE_M)
        scene.render_settings(1600, 900, args.samples)
        stamp("Map: Hub and arc", size=28)
        scene.render(str(out / "map.png"))
        print("island_render: map")


if __name__ == "__main__":
    main()
