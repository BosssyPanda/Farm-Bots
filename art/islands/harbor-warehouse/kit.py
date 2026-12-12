"""Harbor Warehouse kit: the breadth-first simple pass (founder ruling 2026-12-08).

"Crates in, crates out." (stacks and queues). A stone quay around the shared
template (lib/kit.py):
  - the long warehouse along the north edge, with two big doors;
  - a conveyor down the east side carrying a queue of crates from the loading shed;
  - three crate stacks of different heights on the west side, clear of Bossy's pad;
  - a pier off the south-east corner and a boat moored to it, a node of its own
    that play may bob.
Coordinates are play's: x east, z south, metres (lib/kit.py).
"""
from lib import kit as K

NAME, GROUND, SIDE, SEED = "HarborWarehouse", "rock", "soil", 3

HALL_X, HALL_Z, HALL_W, HALL_D, HALL_H, HALL_RISE = 0.5, -6.75, 8.0, 2.2, 2.4, 1.1
DOORS = (-2.0, 2.0)                    # east of the hall's centre
BELT_X, BELT_W, BELT_Y, BELT_Z0, BELT_Z1 = 7.7, 0.9, 0.55, -5.6, 5.6
QUEUE, CRATE = (-4.0, -2.0, 0.0, 2.0, 4.0), 0.6                       # crates on the belt, by z
SHED = (7.7, -6.7)
STACK_X, BOX = -7.6, 0.8
STACKS = ((-1.6, 2), (0.4, 4), (2.4, 3))                              # z, crates high
PIER_Z, PIER_X0, PIER_X1 = 5.1, 8.7, 12.2
PIER_POSTS, BOLLARDS = (9.6, 10.9, 12.0), (9.9, 11.7)
BOAT_X, BOAT_Z = 10.9, 6.65


def warehouse() -> list:
    face = HALL_Z + HALL_D / 2
    parts = K.house(HALL_X, HALL_Z, HALL_W, HALL_D, HALL_H, HALL_RISE, wall="wheat", top="accent", ridge="x",
                    door=None)
    parts += [("soil", K.block(HALL_X + dx, face + 0.02, 1.2, 0.06, 1.8)) for dx in DOORS]
    return parts + [("skyHorizon", K.block(HALL_X, face + 0.03, 2.2, 0.05, 0.4, y=1.95))]


def shed() -> list:
    return K.house(*SHED, 1.8, 1.6, 1.6, 0.8, wall="wheat", top="accent", ridge="x")


def conveyor() -> list:
    """A belt on legs with brass rails, the queue of crates riding on it."""
    length, mid = BELT_Z1 - BELT_Z0, (BELT_Z0 + BELT_Z1) / 2
    parts = [("soil", K.block(BELT_X, mid, BELT_W, length, 0.08, y=BELT_Y))]
    parts += [("sun", K.block(BELT_X + s * (BELT_W / 2 + 0.03), mid, 0.06, length, 0.1, y=BELT_Y)) for s in (-1, 1)]
    legs = [BELT_Z0 + 0.4 + (length - 0.8) * i / 6 for i in range(7)]
    parts += [("soil", K.block(BELT_X + s * 0.4, z, 0.08, 0.08, BELT_Y)) for s in (-1, 1) for z in legs]
    return parts + [("wheat", K.block(BELT_X, z, CRATE, CRATE, CRATE, y=BELT_Y + 0.08)) for z in QUEUE]


def stacks() -> list:
    return [(("wheat", "soil")[k % 2], K.block(STACK_X, z, BOX, BOX, BOX, y=BOX * k))
            for z, count in STACKS for k in range(count)]


def pier() -> list:
    mid, length = (PIER_X0 + PIER_X1) / 2, PIER_X1 - PIER_X0
    parts = [("soil", K.block(mid, PIER_Z, length, 1.0, 0.12, y=-0.1))]
    parts += [("soil", K.post(x, PIER_Z + s * 0.4, 0.07, 0.07, 1.4, y=-1.4, sides=6)) for x in PIER_POSTS for s in (-1, 1)]
    return parts + [("rock", K.post(x, PIER_Z + 0.38, 0.09, 0.07, 0.25, y=0.02, sides=8)) for x in BOLLARDS]


def boat() -> list:
    """Hull, deck, mast, a jib and a flag; its waterline is the node's origin."""
    x, z = BOAT_X, BOAT_Z
    return [("accent", K.post(x, z, 1.1, 1.5, 0.7, y=-0.45, sides=10, squash=0.36)),
            ("wheat", K.post(x, z, 1.42, 1.42, 0.04, y=0.22, sides=10, squash=0.34)),
            ("soil", K.post(x, z, 0.06, 0.05, 2.4, y=0.25, sides=6)),
            ("skyHorizon", K.prism([(x + 0.08, 0.55), (x + 0.08, 2.45), (x + 1.2, 0.6)], z - 0.02, 0.04)),
            ("accent", K.prism([(x, 2.5), (x, 2.75), (x - 0.45, 2.62)], z - 0.015, 0.03))]


def build(pal):
    """Harbor Warehouse in the empty scene; returns its root."""
    b = K.island(pal, NAME, GROUND, SIDE, SEED)
    b.extend(f"GEO_{NAME}_Static", warehouse() + shed() + conveyor() + stacks() + pier())
    b.extend(b.node(f"GEO_{NAME}_Boat", K.at(BOAT_X, BOAT_Z)), boat())
    return b.make()


def proxy() -> list:
    """Harbor Warehouse on the map: the template's base, the warehouse, the shed and the stacks."""
    return (K.proxy_base(GROUND, SIDE, SEED)
            + K.house(HALL_X, HALL_Z, HALL_W, HALL_D, HALL_H, HALL_RISE, wall="wheat", top="accent", ridge="x",
                      door=None)
            + shed() + stacks())
