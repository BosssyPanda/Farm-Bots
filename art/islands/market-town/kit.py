"""Market Town kit: the breadth-first simple pass (founder ruling 2026-12-08).

"Stalls are chaos. Sort them." (arrays and sorting; melons are the puzzle crop).
Around the shared template (lib/kit.py):
  - six market stalls in a row along the north edge, each with one melon on its
    counter, the melons deliberately out of size order;
  - the clock tower north-east and the fountain on the east side;
  - two houses on the west side, clear of Bossy's pad;
  - crates, barrels, two lamps and two trees along the south edge, all low.
Coordinates are play's: x east, z south, metres (lib/kit.py).
"""
import math

from lib import kit as K

NAME, GROUND, SIDE, SEED = "MarketTown", "grass", "soil", 2

STALL_XS = (-4.5, -2.7, -0.9, 0.9, 2.7, 4.5)
STALL_Z, STALL_W, STALL_D, STALL_H = -6.75, 1.5, 1.1, 1.9
COUNTER_H = 0.85
MELONS = (0.22, 0.12, 0.3, 0.16, 0.26, 0.1)            # radii, out of order on purpose
AWNINGS = ("accent", "sun")
TOWER_X, TOWER_Z, TOWER_W, TOWER_H = 7.6, -6.6, 1.4, 4.4
PLINTH_H = 0.4
FACE_Y = 4.1                                           # the clock face's centre height
FOUNTAIN_X, FOUNTAIN_Z = 7.8, 1.2
HOUSES = ((-7.6, -1.4, "skyHorizon", "accent"), (-7.6, 2.3, "wheat", "rock"))
CRATES = ((-3.6, 5.0, 0.0), (-3.05, 5.0, 0.0), (-3.325, 5.0, 0.5))      # x, z, bottom height
BARRELS = ((3.2, 5.2), (3.75, 5.0), (3.45, 5.65))
LAMP_XS, LAMP_Z = (-1.0, 1.0), 4.2
TREES = ((-6.8, 6.2), (6.9, 6.4))


def stall(x: float, melon: float, awning: str) -> list:
    """One stall: four posts, a counter at the front (south) with a melon on it, a coloured awning."""
    front = STALL_Z + STALL_D / 2 - 0.25
    parts = [("wheat", K.block(x, front, STALL_W - 0.1, 0.45, COUNTER_H))]
    parts += [("soil", K.block(x + sx * (STALL_W / 2 - 0.07), STALL_Z + sz * (STALL_D / 2 - 0.07), 0.08, 0.08, STALL_H))
              for sx in (-1, 1) for sz in (-1, 1)]
    parts.append((awning, K.roof(x, STALL_Z, STALL_W, STALL_D, 0.25, STALL_H, ridge="x", overhang=0.1)))
    parts.append(("grass", K.ball(x, front, COUNTER_H + 0.85 * melon, melon, up=0.85 * melon)))
    return parts


def stalls() -> list:
    parts = [("rock", K.block(0.0, STALL_Z, 11.0, 2.0, 0.015))]
    for i, (x, melon) in enumerate(zip(STALL_XS, MELONS)):
        parts += stall(x, melon, AWNINGS[i % 2])
    return parts


def clock_tower() -> list:
    """Plinth, body, cornice and pyramid roof, with a brass clock face and a door facing south."""
    x, z = TOWER_X, TOWER_Z
    face = z + TOWER_W / 2
    top = PLINTH_H + TOWER_H
    hub = K.at(x, face + 0.065, FACE_Y)
    return [("rock", K.block(x, z, TOWER_W + 0.3, TOWER_W + 0.3, PLINTH_H)),
            ("skyHorizon", K.block(x, z, TOWER_W, TOWER_W, TOWER_H, y=PLINTH_H)),
            ("rock", K.block(x, z, TOWER_W + 0.2, TOWER_W + 0.2, 0.2, y=top)),
            ("accent", K.post(x, z, (TOWER_W + 0.2) / math.sqrt(2), 0.0, 1.6, y=top + 0.2, sides=4, turn=45)),
            ("sun", K.disc(x, face, FACE_Y, 0.45)),
            ("soil", K.block(x, face + 0.065, 0.05, 0.03, 0.26, y=FACE_Y)),
            ("soil", K.spin(K.block(x, face + 0.065, 0.04, 0.03, 0.36, y=FACE_Y), 125.0, "south", hub)),
            ("soil", K.block(x, face + 0.02, 0.5, 0.06, 1.0, y=PLINTH_H))]


def fountain() -> list:
    """A stone basin and a raised bowl, each with water a hair above its rim."""
    x, z = FOUNTAIN_X, FOUNTAIN_Z
    return [("rock", K.post(x, z, 1.0, 1.0, 0.45, sides=16)),
            ("water", K.post(x, z, 0.88, 0.88, 0.02, y=0.44, sides=16)),
            ("rock", K.post(x, z, 0.12, 0.1, 0.85, y=0.45, sides=8)),
            ("rock", K.post(x, z, 0.2, 0.42, 0.18, y=1.25, sides=12)),
            ("water", K.post(x, z, 0.36, 0.36, 0.02, y=1.42, sides=12))]


def houses() -> list:
    return [part for x, z, wall, top in HOUSES
            for part in K.house(x, z, 2.2, 2.4, 1.8, 1.0, wall=wall, top=top, ridge="z")]


def south_edge() -> list:
    parts = [("wheat", K.block(x, z, 0.5, 0.5, 0.5, y=y)) for x, z, y in CRATES]
    parts += [("soil", K.post(x, z, 0.24, 0.24, 0.6, sides=10)) for x, z in BARRELS]
    for x in LAMP_XS:
        parts += [("soil", K.post(x, LAMP_Z, 0.05, 0.04, 2.0, sides=6)), ("sun", K.ball(x, LAMP_Z, 2.05, 0.13))]
    return parts + [part for x, z in TREES for part in K.tree(x, z)]


def build(pal):
    """Market Town in the empty scene; returns its root."""
    b = K.island(pal, NAME, GROUND, SIDE, SEED)
    b.extend(f"GEO_{NAME}_Static", stalls() + clock_tower() + fountain() + houses() + south_edge())
    return b.make()


def proxy() -> list:
    """Market Town on the map: the template's base, the stall row and the clock tower."""
    top = PLINTH_H + TOWER_H
    parts = K.proxy_base(GROUND, SIDE, SEED)
    for i, x in enumerate(STALL_XS):
        parts += [("skyHorizon", K.block(x, STALL_Z, STALL_W - 0.2, STALL_D - 0.2, STALL_H)),
                  (AWNINGS[i % 2], K.roof(x, STALL_Z, STALL_W, STALL_D, 0.25, STALL_H, ridge="x", overhang=0.1))]
    return parts + [("skyHorizon", K.block(TOWER_X, TOWER_Z, TOWER_W, TOWER_W, top)),
                    ("accent", K.post(TOWER_X, TOWER_Z, (TOWER_W + 0.2) / math.sqrt(2), 0.0, 1.6, y=top,
                                      sides=4, turn=45))]
