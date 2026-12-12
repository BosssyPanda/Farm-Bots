"""Clockwork Workshop kit: the breadth-first simple pass (founder ruling 2026-12-08).

"Machines need blueprints." (objects, classes and UML). Around the shared template
(lib/kit.py):
  - the workshop hall along the north edge under a sawtooth roof, with a smokestack;
  - a big brass gear on its pedestal north-east, a node of its own that play turns
    about +Z;
  - two machines on the east side;
  - three drafting tables with blueprints along the south edge, and two trees.
Coordinates are play's: x east, z south, metres (lib/kit.py).
"""
from lib import kit as K

NAME, GROUND, SIDE, SEED = "ClockworkWorkshop", "grass", "soil", 4

HALL_X, HALL_Z, HALL_W, HALL_D, HALL_H = -0.5, -6.75, 8.0, 2.1, 2.2
TEETH, TOOTH_H = 4, 0.9
DOOR_XS, WINDOW_XS = (-2.5, 1.5), (-3.7, -0.5, 2.7)
STACK = (-3.6, -7.4)
GEAR_X, GEAR_Z, GEAR_Y = 7.4, -5.9, 1.9          # axle x, the gear's back face z, axle height
GEAR_OUT, GEAR_IN, GEAR_TEETH, GEAR_T = 1.35, 1.12, 12, 0.22
MACHINES = ((7.7, -1.4), (7.7, 2.0))
TABLE_XS, TABLE_Z, TABLE_H = (-4.0, 0.0, 4.0), 5.6, 0.8
TREES = ((-7.5, 6.0), (7.6, 6.3))


def hall() -> list:
    """The hall: rock yard, walls, a sawtooth roof glazed on each tooth's east face, doors, windows, chimney."""
    west, north, face = HALL_X - HALL_W / 2, HALL_Z - HALL_D / 2, HALL_Z + HALL_D / 2
    tooth = HALL_W / TEETH
    parts = [("rock", K.block(HALL_X, HALL_Z + 0.15, HALL_W + 1.0, HALL_D + 0.5, 0.015)),
             ("skyHorizon", K.block(HALL_X, HALL_Z, HALL_W, HALL_D, HALL_H))]
    for k in range(TEETH):
        x0 = west + k * tooth
        profile = [(x0, HALL_H), (x0 + tooth, HALL_H), (x0 + tooth, HALL_H + TOOTH_H)]
        parts += [("accent", K.prism(profile, north, HALL_D)),
                  ("skyTop", K.block(x0 + tooth + 0.02, HALL_Z, 0.04, HALL_D - 0.2, TOOTH_H - 0.2, y=HALL_H + 0.08))]
    parts += [("soil", K.block(x, face + 0.02, 1.0, 0.06, 1.6)) for x in DOOR_XS]
    parts += [("skyTop", K.block(x, face + 0.02, 0.7, 0.05, 0.6, y=1.0)) for x in WINDOW_XS]
    return parts + [("soil", K.post(*STACK, 0.3, 0.26, 4.6, sides=10))]


def gear() -> list:
    return [("sun", K.gear(GEAR_X, GEAR_Z, GEAR_Y, GEAR_OUT, GEAR_IN, GEAR_TEETH, t=GEAR_T)),
            ("rock", K.disc(GEAR_X, GEAR_Z - 0.04, GEAR_Y, 0.3, t=GEAR_T + 0.08))]


def gear_stand() -> list:
    """The pedestal behind the gear and the brass axle that carries it."""
    axle = K.upright(K.post(GEAR_X, GEAR_Z - 0.4, 0.08, 0.08, 0.45, y=GEAR_Y, sides=8), K.at(GEAR_X, GEAR_Z - 0.4, GEAR_Y))
    return [("rock", K.block(GEAR_X, GEAR_Z - 0.45, 0.5, 0.6, GEAR_Y + 0.3)), ("sun", axle)]


def machine(x: float, z: float) -> list:
    return [("rock", K.block(x, z, 1.3, 1.1, 0.9)),
            ("sun", K.post(x - 0.25, z, 0.28, 0.28, 0.55, y=0.9, sides=10)),
            ("soil", K.post(x + 0.35, z - 0.2, 0.06, 0.06, 0.7, y=0.9, sides=6)),
            ("accent", K.block(x + 0.3, z + 0.57, 0.3, 0.04, 0.2, y=0.5))]


def table(x: float) -> list:
    z = TABLE_Z
    return ([("wheat", K.block(x, z, 1.6, 0.9, 0.06, y=TABLE_H))]
            + [("soil", K.block(x + sx * 0.7, z + sz * 0.35, 0.08, 0.08, TABLE_H)) for sx in (-1, 1) for sz in (-1, 1)]
            + [("skyTop", K.block(x, z, 1.2, 0.7, 0.01, y=TABLE_H + 0.06))])


def build(pal):
    """Clockwork Workshop in the empty scene; returns its root."""
    b = K.island(pal, NAME, GROUND, SIDE, SEED)
    b.extend(f"GEO_{NAME}_Static", hall() + gear_stand() + [p for m in MACHINES for p in machine(*m)]
             + [p for x in TABLE_XS for p in table(x)] + [p for x, z in TREES for p in K.tree(x, z)])
    b.extend(b.node(f"GEO_{NAME}_Gear", K.at(GEAR_X, GEAR_Z, GEAR_Y)), gear())
    return b.make()


def proxy() -> list:
    """Clockwork Workshop on the map: the template's base, the hall without its glass, and the gear."""
    return (K.proxy_base(GROUND, SIDE, SEED) + [p for p in hall() if p[0] != "skyTop"]
            + gear_stand() + gear())
