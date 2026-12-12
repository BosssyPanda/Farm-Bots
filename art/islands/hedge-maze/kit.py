"""Hedge Maze kit: the breadth-first simple pass (founder ruling 2026-12-08).

HL. "Find the way out. Then find it faster." (recursion and depth-first search).
Wheat-gravel ground with rock edging around the shared template (lib/kit.py):
  - a hedge maze along the south edge, 14 x 3 cells, carved by a seeded recursive
    backtracker (a depth-first search). It opens on the field side, and its exit is
    the south-row cell the search reaches by the longest path. It stays 1 m high
    because the default camera looks north across it;
  - the gazebo north of the field and an obelisk north-east;
  - clipped topiaries in pots on both sides, clear of Bossy's pad.
Coordinates are play's: x east, z south, metres (lib/kit.py).
"""
import math
from collections import deque

import numpy as np

from lib import kit as K

NAME, GROUND, SIDE, SEED, EDGE = "HedgeMaze", "wheat", "soil", 8, "rock"

COLS, ROWS, CELL = 14, 3, 1.2
MAZE_X, MAZE_Z = -8.4, 4.0                     # the maze's north-west corner; further north, its wall hides the field
HEDGE_T, HEDGE_H = 0.35, 1.0
ENTRANCE = 7                                   # the column open on the north (field) side
STEPS = ((1, 0), (-1, 0), (0, 1), (0, -1))
GAZEBO = (0.5, -6.55)
OBELISK = (7.7, -6.6)
TOPIARIES = ((-3.0, -6.6, "cone"), (3.8, -6.6, "cone"), (-7.6, -6.8, "cone"), (-7.5, -2.0, "ball"),
             (-7.5, 0.8, "cone"), (7.6, -2.5, "ball"), (7.6, 0.6, "cone"))


def carve(seed: int) -> set:
    """The open passages, as pairs of neighbouring cells (column, row), of a perfect maze carved by a
    recursive backtracker from the entrance cell, its choices drawn from ``seed``."""
    rng = np.random.default_rng(seed)
    start = (ENTRANCE, 0)
    seen, stack, passages = {start}, [start], set()
    while stack:
        c, r = stack[-1]
        options = [(c + dc, r + dr) for dc, dr in STEPS
                   if 0 <= c + dc < COLS and 0 <= r + dr < ROWS and (c + dc, r + dr) not in seen]
        if not options:
            stack.pop()
            continue
        step = options[int(rng.integers(len(options)))]
        passages.add(frozenset(((c, r), step)))
        seen.add(step)
        stack.append(step)
    return passages


def exit_column(passages: set) -> int:
    """The column of the south-row cell farthest from the entrance along the maze (the westmost on a tie)."""
    start = (ENTRANCE, 0)
    depth, queue = {start: 0}, deque([start])
    while queue:
        c, r = cell = queue.popleft()
        for dc, dr in STEPS:
            step = (c + dc, r + dr)
            if step not in depth and frozenset((cell, step)) in passages:
                depth[step] = depth[cell] + 1
                queue.append(step)
    return max(range(COLS), key=lambda col: (depth[(col, ROWS - 1)], -col))


def walls(passages: set, out: int) -> list:
    """Every hedge as a pair of grid corners (i, j): the border, open at the entrance and the exit,
    and each wall between neighbouring cells that the maze leaves closed."""
    found = [((i, 0), (i + 1, 0)) for i in range(COLS) if i != ENTRANCE]
    found += [((i, ROWS), (i + 1, ROWS)) for i in range(COLS) if i != out]
    found += [((i, j), (i, j + 1)) for i in (0, COLS) for j in range(ROWS)]
    for c in range(COLS):
        for r in range(ROWS):
            if c + 1 < COLS and frozenset(((c, r), (c + 1, r))) not in passages:
                found.append(((c + 1, r), (c + 1, r + 1)))
            if r + 1 < ROWS and frozenset(((c, r), (c, r + 1))) not in passages:
                found.append(((c, r + 1), (c + 1, r + 1)))
    return found


def hedges() -> list:
    """The maze as hedge blocks: a post on every corner a hedge touches and a run between posts,
    so no two blocks overlap."""
    passages = carve(SEED)
    runs = walls(passages, exit_column(passages))
    x = [MAZE_X + i * CELL for i in range(COLS + 1)]
    z = [MAZE_Z + j * CELL for j in range(ROWS + 1)]
    span = CELL - HEDGE_T
    corners = sorted({corner for run in runs for corner in run})
    parts = [("grass", K.block(x[i], z[j], HEDGE_T, HEDGE_T, HEDGE_H)) for i, j in corners]
    for (i0, j0), (i1, j1) in runs:
        if j0 == j1:
            parts.append(("grass", K.block((x[i0] + x[i1]) / 2, z[j0], span, HEDGE_T, HEDGE_H)))
        else:
            parts.append(("grass", K.block(x[i0], (z[j0] + z[j1]) / 2, HEDGE_T, span, HEDGE_H)))
    return parts


def gazebo() -> list:
    x, z = GAZEBO
    parts = [("rock", K.post(x, z, 1.2, 1.2, 0.25, sides=16))]
    parts += [("skyHorizon", K.post(x + math.cos(a), z + math.sin(a), 0.07, 0.07, 2.0, y=0.25, sides=6))
              for a in (math.radians(22.5 + 45 * k) for k in range(8))]
    return parts + [("accent", K.dome(x, z, 2.25, 1.25, sides=16)), ("sun", K.ball(x, z, 3.6, 0.12))]


def obelisk() -> list:
    x, z = OBELISK
    return [("rock", K.block(x, z, 1.0, 1.0, 0.5)),
            ("skyHorizon", K.post(x, z, 0.42, 0.28, 3.2, y=0.5, sides=4, turn=45)),
            ("sun", K.post(x, z, 0.28, 0.0, 0.35, y=3.7, sides=4, turn=45))]


def topiary(x: float, z: float, shape: str) -> list:
    pot = ("rock", K.post(x, z, 0.3, 0.35, 0.4, sides=10))
    if shape == "cone":
        return [pot, ("grass", K.post(x, z, 0.42, 0.0, 1.5, y=0.4, sides=10))]
    return [pot, ("grass", K.ball(x, z, 0.85, 0.45))]


def build(pal):
    """Hedge Maze in the empty scene; returns its root."""
    b = K.island(pal, NAME, GROUND, SIDE, SEED, edge=EDGE)
    b.extend(f"GEO_{NAME}_Static", hedges() + gazebo() + obelisk() + [p for t in TOPIARIES for p in topiary(*t)])
    return b.make()


def proxy() -> list:
    """Hedge Maze on the map: the template's base, the maze, the gazebo and the obelisk."""
    return K.proxy_base(GROUND, SIDE, SEED) + hedges() + gazebo() + obelisk()
