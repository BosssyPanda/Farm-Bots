"""Home Farm kit: the breadth-first simple pass (founder ruling 2026-12-08).

Bossy's home and the first island the player sees. lib/kit.py supplies the shared
template: plateau, keel, the 12 x 8 field socket, Bossy's pad and the "0,0" stake.
The landmarks use play's placeholder numbers (components/world/islands/home-farm/
layout.ts and Windmill.tsx, m2-play fb97cf4):
  - the red barn north-west, by the pad and tile (0, 0), with hay bales;
  - the windmill on its grass rise north-east; its sails are a node of their own
    that play turns about +Z;
  - the pond and its waterfall over the east edge, each a node of its own (for a
    water material), with a picking proxy;
  - the orchard and a fence along the south edge. Both stay low because the default
    camera looks north across the field.
Coordinates are play's: x east, z south, metres (lib/kit.py).
"""
import math

from lib import kit as K

NAME, GROUND, SIDE, SEED = "HomeFarm", "grass", "soil", 1

# play's layout.ts
BARN_X, BARN_Z, BARN_W, BARN_D, BARN_H, BARN_RISE = -7.6, -6.25, 2.4, 2.2, 1.6, 1.1
BARN_EAVE = 0.05                      # a short overhang keeps the eave clear of Bossy's pad
MILL_X, MILL_Z, RISE_R, RISE_H, TOWER_W, TOWER_H = 7.4, -6.45, 1.3, 0.7, 1.0, 2.8
SAIL_L, SAIL_W = 1.5, 0.28
POND_X, POND_Z, POND_R, POND_H = 7.8, 0.5, 1.05, 0.03
TREES = ((-4.0, 5.6), (0.5, 6.4), (4.8, 5.5))
# lower than play's 2.4 m cones: a round crown that tall would hide part of the field's south row
TRUNK_H, CROWN_H, CROWN_R = 0.6, 1.8, 0.9
# play's Windmill.tsx: the hub 0.3 m below the tower top, its 0.2 m depth in front of the south face
HUB = (MILL_X, MILL_Z + TOWER_W / 2 + 0.1, RISE_H + TOWER_H - 0.3)       # x, z, height
CAP_HALF = TOWER_W / 2 + 0.04         # the cap stays behind the sails' plane

BALE_R, BALE_L = 0.32, 0.5
BALES = ((-8.45, -2.9, 0.0), (-7.8, -2.9, 0.0), (-8.125, -2.9, 0.55))   # x, north face z, bottom height
STONES = (35, 75, 115, 150, -35, -75, -115, -150)   # pond rim, degrees from east (positive: south); east and west open
STONE_RING, STONE_R = 1.15, 0.11
APPLES = ((-60, 10), (-15, -20), (25, 15), (70, -10), (180, 30))       # degrees round from south, elevation
ROCKS = ((-8.3, 1.5, 0.3), (8.4, 6.6, 0.25), (-2.2, 7.1, 0.22))        # x, z, radius
FENCE_Z = 7.55


def barn() -> list:
    """The red barn by the pad: its gable and door face south, a hay-loft door above."""
    gable = BARN_Z + BARN_D / 2 + BARN_EAVE
    parts = K.house(BARN_X, BARN_Z, BARN_W, BARN_D, BARN_H, BARN_RISE, wall="accent", top="rock",
                    ridge="z", overhang=BARN_EAVE)
    parts.append(("skyHorizon", K.block(BARN_X, gable + 0.02, 0.5, 0.05, 0.42, y=BARN_H + 0.12)))
    return parts


def bale(x: float, z: float, y: float) -> K.Mesh:
    """A round hay bale lying north-south, its north face at z, resting at height y."""
    return K.upright(K.post(x, z, BALE_R, BALE_R, BALE_L, y=y + BALE_R, sides=10), K.at(x, z, y + BALE_R))


def windmill() -> list:
    """The windmill on its grass rise: a square tower, a pointed cap and a door facing south."""
    top = RISE_H + TOWER_H
    return [("grass", K.post(MILL_X, MILL_Z, RISE_R, RISE_R * 0.7, RISE_H, sides=16)),
            ("skyHorizon", K.block(MILL_X, MILL_Z, TOWER_W, TOWER_W, TOWER_H, y=RISE_H)),
            ("accent", K.post(MILL_X, MILL_Z, CAP_HALF * math.sqrt(2), 0.0, 0.7, y=top, sides=4, turn=45)),
            ("soil", K.block(MILL_X, MILL_Z + TOWER_W / 2 + 0.02, 0.4, 0.06, 0.75, y=RISE_H))]


def sails() -> list:
    x, z, y = HUB
    return K.rotor(x, z, y, SAIL_L, SAIL_W, blades=4, sail="wheat", hub="rock")


def pond() -> list:
    """Water a hair above the turf and rim stones, open east (the outflow) and west (the field)."""
    parts = [("water", K.post(POND_X, POND_Z, POND_R, POND_R, POND_H, sides=24))]
    for deg in STONES:
        a = math.radians(deg)
        parts.append(("rock", K.ball(POND_X + STONE_RING * math.cos(a), POND_Z + STONE_RING * math.sin(a),
                                     0.03, STONE_R, up=0.09)))
    return parts


def waterfall() -> list:
    """The outflow from the pond's east edge to the plateau's lip, and the sheet falling past the keel."""
    lip = K.PLATEAU_W / 2
    start = POND_X + POND_R - 0.1
    return [("water", K.block((start + lip + 0.03) / 2, POND_Z, lip + 0.03 - start, 0.36, 0.035)),
            ("water", K.block(lip + 0.06, POND_Z, 0.06, 0.36, 3.6, y=0.035 - 3.6))]


def orchard() -> list:
    """Play's three trees as apple trees: a round crown with red apples on it."""
    centre = TRUNK_H + CROWN_H / 2
    parts = []
    for x, z in TREES:
        parts += K.tree(x, z, r=CROWN_R, crown=CROWN_H, trunk=TRUNK_H)
        for around, up in APPLES:
            a, e = math.radians(around), math.radians(up)
            parts.append(("accent", K.ball(x + CROWN_R * math.cos(e) * math.sin(a),
                                           z + CROWN_R * math.cos(e) * math.cos(a),
                                           centre + CROWN_H / 2 * math.sin(e), 0.09)))
    return parts


def rocks() -> list:
    return [("rock", K.ball(x, z, 0.2 * r, r, up=0.7 * r)) for x, z, r in ROCKS]


def build(pal):
    """Home Farm in the empty scene; returns its root."""
    b = K.island(pal, NAME, GROUND, SIDE, SEED)
    b.extend(f"GEO_{NAME}_Static", barn() + [("wheat", bale(*spot)) for spot in BALES] + windmill()
             + orchard() + K.fence(-8.6, 8.6, FENCE_Z) + rocks())
    b.extend(b.node(f"GEO_{NAME}_WindmillBlades", K.at(*HUB)), sails())
    b.extend(b.node(f"GEO_{NAME}_Pond", K.at(POND_X, POND_Z)), pond())
    b.extend(b.node(f"GEO_{NAME}_Waterfall", K.at(K.PLATEAU_W / 2, POND_Z)), waterfall())
    b.collider(f"COL_{NAME}_Pond", K.post(POND_X, POND_Z, POND_R, POND_R, 0.1, sides=12))
    return b.make()


def proxy() -> list:
    """Home Farm on the map: the template's base, the barn, the windmill, the pond and the trees."""
    return (K.proxy_base(GROUND, SIDE, SEED) + barn() + windmill()
            + [("water", K.post(POND_X, POND_Z, POND_R, POND_R, POND_H, sides=10))]
            + [part for x, z in TREES for part in K.tree(x, z, r=CROWN_R, crown=CROWN_H, trunk=TRUNK_H)])
