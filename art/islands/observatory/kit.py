"""Observatory kit: the breadth-first simple pass (founder ruling 2026-12-08).

HL. "Predict the harvest before it happens." (machine learning). A rocky island
around the shared template (lib/kit.py):
  - the domed observatory north of the field, its brass telescope pointing north-east;
  - a weather station north-west, clear of Bossy's pad;
  - a scatter plot on the east side: two clusters and the line fitted through them;
  - a bar chart along the south edge whose last, red bar is the prediction, and grass
    tufts on the rock.
Coordinates are play's: x east, z south, metres (lib/kit.py).
"""
import math

import numpy as np

from lib import kit as K

NAME, GROUND, SIDE, SEED = "Observatory", "rock", "soil", 9

DOME_X, DOME_Z = 0.5, -6.6
DRUM_R, DRUM_H, PLINTH_H = 1.3, 2.2, 0.3
SIDES, TURN = 16, 11.25                        # turned so one face looks south
SCOPE_Y, SCOPE_L = 2.9, 2.7
SCOPE_LEAN, SCOPE_BEARING = 50.0, 40.0         # degrees from upright, towards compass bearing 40
MAST, MAST_H = (-7.6, -6.6), 3.2
BARS = ((-3.0, 0.5), (-1.8, 0.75), (-0.6, 1.05), (0.6, 0.9), (1.8, 1.35))   # x, height; the last is the prediction
CHART_Z = 5.8
PLOT_X, PLOT_Z = 7.75, 0.2
CLUSTERS = (("skyTop", -0.5, 0.9), ("accent", 0.45, -0.9))                # colour, offset from the plot's centre
DOTS, SPREAD = 7, 0.25
FIT_BEARING = 28.0                             # the fitted line runs south-west to north-east through the clusters
TUFTS = ((-8.0, 3.5), (-7.0, 7.0), (6.8, 6.8), (8.2, 4.5), (4.0, 7.3), (-4.5, 7.4))
RING = {"sides": SIDES, "turn": TURN}


def observatory() -> list:
    """Plinth, drum, dome, the telescope leaning out of the dome, a door facing south."""
    x, z = DOME_X, DOME_Z
    pivot = K.at(x, z, SCOPE_Y)
    scope = K.post(x, z, 0.2, 0.24, SCOPE_L, y=SCOPE_Y, sides=10)
    scope = K.spin(K.spin(scope, -SCOPE_LEAN, "east", pivot), SCOPE_BEARING, "up", pivot)
    return [("rock", K.post(x, z, DRUM_R + 0.08, DRUM_R + 0.08, PLINTH_H, **RING)),
            ("skyHorizon", K.post(x, z, DRUM_R, DRUM_R, DRUM_H, y=PLINTH_H, **RING)),
            ("rock", K.dome(x, z, PLINTH_H + DRUM_H, DRUM_R, sides=SIDES)),
            ("sun", scope),
            ("soil", K.block(x, z + DRUM_R * math.cos(math.radians(180 / SIDES)) + 0.02, 0.7, 0.06, 1.5,
                             y=PLINTH_H))]


def weather() -> list:
    """A mast with a three-cup anemometer and an instrument box on legs."""
    x, z = MAST
    hub = K.at(x, z, MAST_H)
    parts = [("soil", K.post(x, z, 0.06, 0.05, MAST_H, sides=6)),
             ("skyHorizon", K.block(x - 0.8, z - 0.3, 0.6, 0.5, 0.6, y=0.9))]
    parts += [("soil", K.block(x - 0.8 + sx * 0.25, z - 0.3 + sz * 0.2, 0.05, 0.05, 0.9))
              for sx in (-1, 1) for sz in (-1, 1)]
    for bearing in (90.0, 210.0, 330.0):
        a = math.radians(bearing)
        parts += [("sun", K.spin(K.block(x, z - 0.16, 0.03, 0.32, 0.03, y=MAST_H), bearing, "up", hub)),
                  ("sun", K.ball(x + 0.32 * math.sin(a), z - 0.32 * math.cos(a), MAST_H + 0.015, 0.07))]
    return parts


def chart() -> list:
    xs = [x for x, _ in BARS]
    parts = [("rock", K.block((xs[0] + xs[-1]) / 2, CHART_Z, xs[-1] - xs[0] + 1.4, 1.2, 0.1))]
    return parts + [("accent" if i == len(BARS) - 1 else "skyTop", K.block(x, CHART_Z, 0.7, 0.7, h, y=0.1))
                    for i, (x, h) in enumerate(BARS)]


def scatter() -> list:
    """Two seeded clusters of dots on a stone plate and the line fitted through them."""
    rng = np.random.default_rng(SEED)
    parts = [("rock", K.block(PLOT_X, PLOT_Z, 2.0, 3.2, 0.12))]
    for colour, dx, dz in CLUSTERS:
        for ox, oz in np.clip(rng.normal(0.0, SPREAD, (DOTS, 2)), -0.4, 0.4):
            parts.append((colour, K.ball(PLOT_X + dx + float(ox), PLOT_Z + dz + float(oz), 0.16, 0.07)))
    line = K.block(PLOT_X, PLOT_Z, 0.05, 3.0, 0.03, y=0.12)
    return parts + [("soil", K.spin(line, FIT_BEARING, "up", K.at(PLOT_X, PLOT_Z, 0.12)))]


def build(pal):
    """Observatory in the empty scene; returns its root."""
    b = K.island(pal, NAME, GROUND, SIDE, SEED)
    b.extend(f"GEO_{NAME}_Static", observatory() + weather() + chart() + scatter()
             + [("grass", K.tuft(x, z)) for x, z in TUFTS])
    return b.make()


def proxy() -> list:
    """Observatory on the map: the template's base and the observatory."""
    return K.proxy_base(GROUND, SIDE, SEED) + observatory()
