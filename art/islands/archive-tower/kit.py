"""Archive Tower kit: the breadth-first simple pass (founder ruling 2026-12-08).

"Every harvest gets recorded." (files and SQL). Around the shared template
(lib/kit.py):
  - the archive tower north of the field: eight-sided, banded, with window slits
    and a red spire;
  - the archivist's annex north-west, clear of Bossy's pad;
  - the ledger on the east side: a stone table of records with a header row and
    five rows of three fields, like a database table;
  - a bench and two trees along the south edge.
Coordinates are play's: x east, z south, metres (lib/kit.py).
"""
import math

from lib import kit as K

NAME, GROUND, SIDE, SEED = "ArchiveTower", "grass", "soil", 5

TOWER_X, TOWER_Z = 0.5, -6.6
R0, R1, TOWER_H = 1.25, 1.05, 8.0              # radius at the foot and at the top, height
SIDES, TURN = 8, 22.5                           # turned so one face looks south
BANDS, SLITS = (2.6, 5.3), (3.3, 4.4, 6.0, 7.0)
ANNEX = (-7.6, -6.6)
LEDGER_X, LEDGER_Z, LEDGER_W, LEDGER_D, LEDGER_H = 7.85, -0.8, 2.2, 5.0, 0.3
HEADER_Z = -2.9
ROWS, COLUMNS = (-2.2, -1.4, -0.6, 0.2, 1.0), (7.2, 7.85, 8.5)
BENCH_Z = 5.5
TREES = ((-6.5, 6.0), (6.8, 5.8))
RING = {"sides": SIDES, "turn": TURN}


def radius(y: float) -> float:
    return R0 + (R1 - R0) * y / TOWER_H


def face(y: float) -> float:
    """The z of the tower's south face at height y."""
    return TOWER_Z + radius(y) * math.cos(math.radians(180 / SIDES))


def tower() -> list:
    x, z = TOWER_X, TOWER_Z
    parts = [("rock", K.block(x, z, 4.6, 2.6, 0.015)),
             ("skyHorizon", K.post(x, z, R0, R1, TOWER_H, **RING))]
    parts += [("rock", K.post(x, z, radius(y) + 0.07, radius(y + 0.25) + 0.07, 0.25, y=y, **RING)) for y in BANDS]
    parts += [("rock", K.post(x, z, R1 + 0.15, R1 + 0.15, 0.3, y=TOWER_H, **RING)),
              ("accent", K.post(x, z, R1 + 0.25, 0.0, 2.4, y=TOWER_H + 0.3, **RING)),
              ("sun", K.ball(x, z, TOWER_H + 2.75, 0.15)),
              ("soil", K.block(x, face(0.0) + 0.03, 0.8, 0.08, 1.4))]
    return parts + [("skyTop", K.block(x, face(y + 0.4) + 0.02, 0.25, 0.06, 0.8, y=y)) for y in SLITS]


def annex(door: str | None = "soil") -> list:
    return K.house(*ANNEX, 2.4, 2.0, 2.0, 1.0, wall="skyHorizon", top="accent", ridge="x", door=door)


def ledger() -> list:
    parts = [("rock", K.block(LEDGER_X, LEDGER_Z, LEDGER_W, LEDGER_D, LEDGER_H)),
             ("accent", K.block(LEDGER_X, HEADER_Z, LEDGER_W - 0.3, 0.5, 0.08, y=LEDGER_H))]
    return parts + [("wheat", K.block(x, z, 0.55, 0.6, 0.06, y=LEDGER_H)) for z in ROWS for x in COLUMNS]


def south_edge() -> list:
    bench = [("wheat", K.block(0.0, BENCH_Z, 1.6, 0.4, 0.08, y=0.42))]
    bench += [("soil", K.block(x, BENCH_Z, 0.08, 0.36, 0.42)) for x in (-0.65, 0.65)]
    return bench + [part for x, z in TREES for part in K.tree(x, z)]


def build(pal):
    """Archive Tower in the empty scene; returns its root."""
    b = K.island(pal, NAME, GROUND, SIDE, SEED)
    b.extend(f"GEO_{NAME}_Static", tower() + annex() + ledger() + south_edge())
    return b.make()


def proxy() -> list:
    """Archive Tower on the map: the template's base, the tower and its spire, the annex."""
    return (K.proxy_base(GROUND, SIDE, SEED)
            + [("skyHorizon", K.post(TOWER_X, TOWER_Z, R0, R1, TOWER_H, **RING)),
               ("accent", K.post(TOWER_X, TOWER_Z, R1 + 0.25, 0.0, 2.4, y=TOWER_H, **RING))]
            + annex(door=None))
