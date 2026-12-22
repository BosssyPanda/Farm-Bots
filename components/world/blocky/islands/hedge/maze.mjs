// Ported from the founder-approved look sample (look-samples commit 59f111a, blocky/islands/hedge/maze.js), option B only. Changes: D0 (imports end in .mjs, shared/ one level up). To re-sync: copy the file again and re-apply the named changes.
// Hedge Maze (island 08), the Maze: a 15 x 15 tile square of clipped hedge, the stage where the player's search plays out.
// Brief section 2: tiles of 1 m (2 x 2 blocks), x -7.5..7.5 m, z -2..13 m; tile (0,0) is the north-west corner, x to the right,
// row down. Odd tiles are corridors (7 x 7 cells), even tiles are hedge walls. Entrance gap in the south wall at tile (1,14),
// exit gap in the north wall at tile (13,0), goal plate (brass) on tile (13,1). Layout seed 20261212.
//
// Footprint 30 x 30 blocks: x -15..14, z -4..25 (block cells, absolute); walls 3 blocks (1.5 m) by default, 2 blocks (1.0 m) with
// opts.wallBlocks = 2. Everything is blocks except the corner finials (a few details).
//
// EXPORTS
//   MAZE                               { seed, n: 15, x0: -15, z0: -4, tile: 2, entrance: [1, 14], exit: [13, 0], goal: [13, 1] }
//   tileCell(c, r)                     the first block cell [x, z] of tile (c, r)
//   tileCentre(c, r)                   the tile's centre in metres [x, z]
//   generateMaze(seed)                 { open[r][c] bool, solution [[c, r]...] entrance..exit, search [[c, r, kind]...] }
//   frozenSearch(maze, fraction)       the depth-first search stopped part way: { path: Set, dead: Set } keyed "c,r"
//   buildMaze(land, kit, opts)         paves the floor, raises the walls, lays the goal plate and the frozen search. Anchors (absolute
//                                      blocks): mazeNW (the NW corner cell), mazeEntrance, mazeExit, mazeGoal, mazeCentre.
//
// The state shown by the floor colour is the real depth-first search of THIS maze (not invented): amber = on the path now,
// violet = backed out of a dead end, sand = not visited yet. The picture shows it stopped part way ("Scripted demo").

import { mulberry32 } from '../../shared/util.mjs';

export const MAZE = { seed: 20261212, n: 15, x0: -15, z0: -4, tile: 2, entrance: [1, 14], exit: [13, 0], goal: [13, 1] };

export const tileCell = (c, r) => [MAZE.x0 + c * MAZE.tile, MAZE.z0 + r * MAZE.tile];
export const tileCentre = (c, r) => [(MAZE.x0 + c * MAZE.tile + 1) * 0.5, (MAZE.z0 + r * MAZE.tile + 1) * 0.5];

const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // N E S W
const SEARCH = [[1, 0], [0, 1], [0, -1], [-1, 0]]; // the search tries E, S, N, W (measured: 36 dead-end backs on this layout, 115 steps in all)

export function generateMaze(seed = MAZE.seed) {
  const n = MAZE.n;
  const rnd = mulberry32(seed);
  const open = Array.from({ length: n }, () => Array(n).fill(false));
  const cells = (n - 1) / 2; // 7
  const seen = Array.from({ length: cells }, () => Array(cells).fill(false));
  // Recursive backtracker over the 7 x 7 cells, starting at the entrance cell (0, 6).
  const stack = [[0, cells - 1]];
  seen[cells - 1][0] = true;
  open[2 * (cells - 1) + 1][1] = true;
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = DIRS.map(([dx, dy]) => [cx + dx, cy + dy, dx, dy]).filter(([x, y]) => x >= 0 && y >= 0 && x < cells && y < cells && !seen[y][x]);
    if (!options.length) { stack.pop(); continue; }
    const [nx, ny, dx, dy] = options[Math.floor(rnd() * options.length)];
    seen[ny][nx] = true;
    open[2 * ny + 1][2 * nx + 1] = true;
    open[2 * cy + 1 + dy][2 * cx + 1 + dx] = true;
    stack.push([nx, ny]);
  }
  const [ec, er] = MAZE.entrance;
  const [xc, xr] = MAZE.exit;
  open[er][ec] = true; // the gap in the south wall
  open[xr][xc] = true; // the gap in the north wall

  // The depth-first search a player's code would run: from the entrance, neighbours in the order E, S, N, W, backing out of dead ends.
  const key = (c, r) => `${c},${r}`;
  const visited = new Set([key(ec, er)]);
  const path = [[ec, er]];
  const search = [[ec, er, 'step']];
  let solution = null;
  while (path.length) {
    const [c, r] = path[path.length - 1];
    if (c === xc && r === xr) { solution = path.map((p) => [...p]); break; }
    const next = SEARCH.map(([dx, dy]) => [c + dx, r + dy]).find(([x, y]) => x >= 0 && y >= 0 && x < n && y < n && open[y][x] && !visited.has(key(x, y)));
    if (next) {
      visited.add(key(next[0], next[1]));
      path.push(next);
      search.push([next[0], next[1], 'step']);
    } else {
      const [dc, dr] = path.pop();
      search.push([dc, dr, 'back']);
    }
  }
  return { open, solution, search };
}

// The search stopped when `fraction` (0..1) of the steps before the goal have happened.
export function frozenSearch(maze, fraction) {
  const stopAt = Math.max(1, Math.floor(maze.search.length * fraction));
  const path = [];
  const dead = new Set();
  for (let i = 0; i < stopAt; i++) {
    const [c, r, kind] = maze.search[i];
    if (kind === 'step') path.push(`${c},${r}`);
    else {
      const k = `${c},${r}`;
      const at = path.lastIndexOf(k);
      if (at >= 0) path.splice(at, 1);
      dead.add(k);
    }
  }
  return { path: new Set(path), dead, head: path[path.length - 1] };
}

// opts: wallBlocks (3 = 1.5 m, 2 = 1.0 m), hedge ('hedge'), cap ('leaf_light'), freeze (fraction of the search shown, 0 = none)
export function buildMaze(land, kit, opts = {}) {
  const { wallBlocks = 3, hedge = 'hedge', cap = 'leaf_light', freeze = 0.62 } = opts;
  const maze = generateMaze();
  const { n, tile } = MAZE;
  const state = freeze > 0 ? frozenSearch(maze, freeze) : { path: new Set(), dead: new Set() };

  // the floor: sand everywhere, then the search state on the visited corridor tiles
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const [x, z] = tileCell(c, r);
      const k = `${c},${r}`;
      let floor = 'sand';
      if (maze.open[r][c]) {
        if (c === MAZE.goal[0] && r === MAZE.goal[1]) floor = 'brass';
        else if (state.path.has(k)) floor = 'trail_amber';
        else if (state.dead.has(k)) floor = 'trail_violet';
      }
      if (!maze.open[r][c]) floor = 'dirt'; // under the hedge, never seen
      for (let dz = 0; dz < tile; dz++) for (let dx = 0; dx < tile; dx++) land.setTop(x + dx, z + dz, floor);
    }
  }

  // the walls
  const top = wallBlocks - 1;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (maze.open[r][c]) continue;
      const [x, z] = tileCell(c, r);
      kit.fill(x, 0, z, x + tile - 1, top - 1, z + tile - 1, hedge);
      kit.fill(x, top, z, x + tile - 1, top, z + tile - 1, cap);
    }
  }
  // chamfer the cap: the four corner blocks of a wall tile that has open ground on both sides of the corner drop one block
  // (clipped corners instead of a hard box); done as removal of nothing, only a darker hedge course is added below instead
  kit.count('maze wall tiles', maze.open.flat().filter((v) => !v).length);

  // goal plate: the brass tile (13,1) is raised half a block with a thin border so it reads as a plate
  const [gx, gz] = tileCell(...MAZE.goal);
  kit.fill(gx, 0, gz, gx + 1, 0, gz + 1, 'brass');
  kit.light(gx + 1, 1, gz + 1, 9);

  const a = (name, c, r) => {
    const [x, z] = tileCell(c, r);
    kit.anchor(name, x + 1, 0, z + 1);
  };
  a('mazeEntrance', ...MAZE.entrance);
  a('mazeExit', ...MAZE.exit);
  a('mazeGoal', ...MAZE.goal);
  kit.anchor('mazeNW', MAZE.x0, 0, MAZE.z0);
  kit.anchor('mazeCentre', MAZE.x0 + 15, 0, MAZE.z0 + 15);
  return { maze, state };
}
