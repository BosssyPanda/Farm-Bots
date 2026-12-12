"""The archipelago map: a low-poly proxy of each island at its place in the Hub and arc
layout (founder, 2026-12-08), a landing socket on each island's layout point (play's
world.json files use the same numbers), and a few islets in the gaps. Each island's kit.py
draws its own proxy(), so the map and the kits share one palette and silhouette.

Positions are game space, as three.js and play read them: x east, z south, metres; the
camera looks north from the south. Home Farm sits front and centre, islands 2-7 on an arc
behind it, left to right in unlock order, and both HL islands at the back.
"""
from lib import kit as K

LAYOUT = (                                   # island id, x, z; in unlock order
    ("home-farm", 0.0, 0.0),
    ("market-town", -52.0, -18.0),
    ("harbor-warehouse", -35.0, -37.0),
    ("clockwork-workshop", -12.5, -47.0),
    ("archive-tower", 12.5, -47.0),
    ("signal-lighthouse", 35.0, -37.0),
    ("windmill-works", 52.0, -18.0),
    ("hedge-maze", -18.0, -96.0),
    ("observatory", 18.0, -96.0),
)
ISLETS = ((-24.0, -14.0, 1.8), (24.0, -16.0, 1.4), (-43.0, -60.0, 2.4),   # x, z, radius
          (45.0, -58.0, 2.0), (0.0, -71.0, 1.6))


def islet(x: float, z: float, r: float, turn: float) -> list:
    """A grass cap on a pointed rock, with a tree on the larger ones."""
    depth = 1.4 * r
    parts = [("grass", K.post(x, z, r, r, 0.3, y=-0.3, sides=9, turn=turn)),
             ("rock", K.post(x, z, 0.15 * r, 0.9 * r, depth, y=-0.3 - depth, sides=9, turn=turn))]
    if r >= 1.8:
        parts += K.tree(x, z, r=0.45 * r, crown=0.9 * r, trunk=0.3 * r, trunk_r=0.07 * r)
    return parts


def build(pal):
    """The map in the empty scene; returns its root."""
    b = K.Builder(pal, "RIG_Map")
    for island_id, x, z in LAYOUT:
        island = K.island_module(island_id)
        node = b.node(f"GEO_Map_{island.NAME}", K.at(x, z))
        b.extend(node, island.proxy(), local=True)
        b.socket(f"SOCK_Map_{island.NAME}_Landing", (0.0, 0.0, 0.0), parent=node, local=True)
    b.extend(b.node("GEO_Map_Islets"),
             [part for i, (x, z, r) in enumerate(ISLETS) for part in islet(x, z, r, 20.0 * i)])
    return b.make()
