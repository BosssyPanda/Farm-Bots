"""Signal Lighthouse kit: the breadth-first simple pass (founder ruling 2026-12-08).

"Talk to ships in ones and zeros." (binary and logic gates). A rocky island around
the shared template (lib/kit.py):
  - the striped lighthouse north-east; its lamp is a node of its own that play
    turns about +Y;
  - the keeper's cottage north-west, clear of Bossy's pad;
  - a row of eight signal lamps along the south edge: one byte, a lamp per bit;
  - a signal flag on the west side, and grass tufts on the rock.
Coordinates are play's: x east, z south, metres (lib/kit.py).
"""
import math

from lib import kit as K

NAME, GROUND, SIDE, SEED = "SignalLighthouse", "rock", "soil", 6

LIGHT_X, LIGHT_Z = 7.5, -6.5
BODY_Y, BAND_H, BANDS = 0.4, 1.6, 4
R_FOOT, R_TOP = 0.95, 0.65
SIDES, TURN = 12, 15.0                         # turned so one face looks south
LAMP_Y = 7.4
COTTAGE = (-7.6, -6.6)
BITS_Z = 5.9
BIT_XS = tuple(-5.25 + 1.5 * i for i in range(8))
FLAG = (-7.6, 1.0)
TUFTS = ((-8.0, 4.0), (-7.2, 7.2), (8.0, 3.0), (7.4, 7.0), (2.5, 7.3), (-3.0, 7.4))
RING = {"sides": SIDES, "turn": TURN}


def r_at(y: float) -> float:
    return R_FOOT + (R_TOP - R_FOOT) * (y - BODY_Y) / (BAND_H * BANDS)


def lighthouse() -> list:
    """Plinth, four alternating bands, the gallery, six lantern posts, the cap and a door facing south."""
    x, z = LIGHT_X, LIGHT_Z
    top = BODY_Y + BAND_H * BANDS
    lantern = top + 0.15
    parts = [("rock", K.post(x, z, 1.25, 1.15, BODY_Y, **RING))]
    for k in range(BANDS):
        y = BODY_Y + BAND_H * k
        parts.append((("accent", "skyHorizon")[k % 2], K.post(x, z, r_at(y), r_at(y + BAND_H), BAND_H, y=y, **RING)))
    parts.append(("rock", K.post(x, z, R_FOOT, R_FOOT, 0.15, y=top, **RING)))
    parts += [("rock", K.post(x + 0.55 * math.cos(a), z + 0.55 * math.sin(a), 0.04, 0.04, 0.9, y=lantern, sides=4))
              for a in (math.radians(60 * k) for k in range(6))]
    return parts + [("accent", K.post(x, z, 0.7, 0.0, 0.7, y=lantern + 0.9, **RING)),
                    ("sun", K.ball(x, z, lantern + 1.65, 0.1)),
                    ("soil", K.block(x, z + R_FOOT * math.cos(math.radians(180 / SIDES)) + 0.02, 0.5, 0.06, 0.95,
                                     y=BODY_Y))]


def lamp() -> list:
    """The lamp and the lens bar through it; the node's origin is the lamp's centre."""
    return [("sun", K.ball(LIGHT_X, LIGHT_Z, LAMP_Y, 0.28)),
            ("skyHorizon", K.block(LIGHT_X, LIGHT_Z, 0.9, 0.12, 0.2, y=LAMP_Y - 0.1))]


def cottage(door: str | None = "soil") -> list:
    x, z = COTTAGE
    return (K.house(x, z, 2.3, 2.2, 1.8, 1.0, wall="skyHorizon", top="rock", ridge="x", door=door)
            + [("soil", K.block(x - 0.6, z - 0.3, 0.35, 0.35, 3.3))])


def bits() -> list:
    """Eight lamp posts on one cable, a bit each."""
    parts = [("soil", K.block((BIT_XS[0] + BIT_XS[-1]) / 2, BITS_Z, BIT_XS[-1] - BIT_XS[0], 0.04, 0.04, y=1.45))]
    for x in BIT_XS:
        parts += [("soil", K.post(x, BITS_Z, 0.07, 0.06, 1.6, sides=6)), ("sun", K.ball(x, BITS_Z, 1.72, 0.16))]
    return parts


def flag() -> list:
    x, z = FLAG
    return [("soil", K.post(x, z, 0.05, 0.04, 3.0, sides=6)),
            ("accent", K.prism([(x, 2.55), (x, 2.95), (x + 0.7, 2.75)], z - 0.015, 0.03))]


def build(pal):
    """Signal Lighthouse in the empty scene; returns its root."""
    b = K.island(pal, NAME, GROUND, SIDE, SEED)
    b.extend(f"GEO_{NAME}_Static", lighthouse() + cottage() + bits() + flag()
             + [("grass", K.tuft(x, z)) for x, z in TUFTS])
    b.extend(b.node(f"GEO_{NAME}_Lamp", K.at(LIGHT_X, LIGHT_Z, LAMP_Y)), lamp())
    return b.make()


def proxy() -> list:
    """Signal Lighthouse on the map: the template's base, the lighthouse with its lamp, the cottage."""
    return K.proxy_base(GROUND, SIDE, SEED) + lighthouse() + lamp() + cottage(door=None)
