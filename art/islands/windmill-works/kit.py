"""Windmill Works kit: the breadth-first simple pass (founder ruling 2026-12-08).

"Keep the mill turning." (run-length encoding, scheduling and encryption; HL control
loops and irrigation). Golden wheat ground with rock edging around the shared
template (lib/kit.py):
  - the stone mill north of the field, with a balcony ring and a red dome cap; its
    sails are a node of their own that play turns about +Z;
  - the miller's house north-west with grain sacks, clear of Bossy's pad;
  - two silos on the east side;
  - an irrigation channel along the south edge with a sluice gate, and two trees.
Coordinates are play's: x east, z south, metres (lib/kit.py).
"""
import math

from lib import kit as K

NAME, GROUND, SIDE, SEED, EDGE = "WindmillWorks", "wheat", "soil", 7, "rock"

MILL_X, MILL_Z = 0.5, -6.7
BASE_H, MILL_R0, MILL_R1, MILL_H = 0.5, 1.05, 0.8, 5.0
SIDES, TURN = 12, 15.0                         # turned so one face looks south
BALCONY_Y, CAP_R = 1.6, 0.85
HUB = (MILL_X, -5.8, 5.25)                     # x, z, height: the hub's back touches the tower
SAIL_L, SAIL_W = 2.8, 0.5                      # the lowest tip clears the balcony
HOUSE = (-7.6, -6.6)
SACKS = ((-8.4, -4.8), (-7.9, -4.6), (-8.2, -4.15))
SILOS, SILO_R, SILO_H = ((7.7, -6.4), (7.7, -4.2)), 0.75, 3.4
CHANNEL_Z, CHANNEL_X0, CHANNEL_X1, GATE_X = 4.4, -5.7, 6.7, -2.0
TREES = ((-7.4, 6.4), (7.6, 6.0))
RING = {"sides": SIDES, "turn": TURN}


def mill() -> list:
    x, z = MILL_X, MILL_Z
    face = z + MILL_R0 * math.cos(math.radians(180 / SIDES))
    return [("rock", K.post(x, z, 1.2, 1.15, BASE_H, **RING)),
            ("rock", K.post(x, z, MILL_R0, MILL_R1, MILL_H, y=BASE_H, **RING)),
            ("soil", K.post(x, z, 1.35, 1.35, 0.12, y=BALCONY_Y, **RING)),
            ("accent", K.dome(x, z, BASE_H + MILL_H, CAP_R)),
            ("soil", K.block(x, face + 0.01, 0.6, 0.06, 1.1, y=BASE_H))]


def sails() -> list:
    x, z, y = HUB
    return K.rotor(x, z, y, SAIL_L, SAIL_W, blades=4, sail="skyHorizon", hub="soil")


def house(door: str | None = "soil") -> list:
    return K.house(*HOUSE, 2.3, 2.2, 2.0, 1.1, wall="skyHorizon", top="accent", ridge="x", door=door)


def silos() -> list:
    return [part for x, z in SILOS
            for part in (("skyHorizon", K.post(x, z, SILO_R, SILO_R, SILO_H, sides=12)),
                         ("rock", K.dome(x, z, SILO_H, SILO_R)))]


def channel() -> list:
    """Water between two rock lips, with a sluice gate across it."""
    mid, length = (CHANNEL_X0 + CHANNEL_X1) / 2, CHANNEL_X1 - CHANNEL_X0
    parts = [("water", K.block(mid, CHANNEL_Z, length, 0.4, 0.03))]
    parts += [("rock", K.block(mid, CHANNEL_Z + s * 0.26, length, 0.12, 0.08)) for s in (-1, 1)]
    return parts + [("soil", K.block(GATE_X, CHANNEL_Z, 0.12, 0.7, 0.5)),
                    ("soil", K.block(GATE_X, CHANNEL_Z, 0.5, 0.08, 0.08, y=0.5))]


def build(pal):
    """Windmill Works in the empty scene; returns its root."""
    b = K.island(pal, NAME, GROUND, SIDE, SEED, edge=EDGE)
    b.extend(f"GEO_{NAME}_Static", mill() + house() + [("skyHorizon", K.ball(x, z, 0.3, 0.28, up=0.33))
                                                        for x, z in SACKS]
             + silos() + channel() + [part for x, z in TREES for part in K.tree(x, z)])
    b.extend(b.node(f"GEO_{NAME}_Blades", K.at(*HUB)), sails())
    return b.make()


def proxy() -> list:
    """Windmill Works on the map: the template's base, the mill and its sails, the house, the silos."""
    return K.proxy_base(GROUND, SIDE, SEED) + mill() + sails() + house(door=None) + silos()
