// Hedge Maze's build, assembled (D19, not in the look sample, where index.js did this on the page): the plan (plan.mjs) with the real
// building scripts for option B (the Topiary Tree landmark, the cottage, the glasshouse), meshed. No three.js in here: it runs in the
// island worker. The game's island arrives with no search drawn on the floor and no cube on the Call Rail (no run has played yet).
import { meshWorld } from '../../voxels-core.mjs';
import { buildIsland } from './plan.mjs';
import * as cottageB from './buildings/cottage.mjs';
import * as glasshouseB from './buildings/glasshouse.mjs';
import * as treeB from './buildings/topiaryTree.mjs';

/** The sample's default wall: 1.0 m (2 blocks); at 1.5 m the walls hide about half of the floor tiles from the field camera. */
export const WALL_BLOCKS = 2;

export function buildHedgeMaze() {
  const island = buildIsland(
    {
      fractalTree: (kit, at, o) => treeB.build(kit, at, { ...o, parts: false }),
      cottage: cottageB.build,
      glasshouse: glasshouseB.build,
    },
    { option: 'B', wall: WALL_BLOCKS, freeze: 0, railDepth: 0 },
  );
  return island.finish(meshWorld);
}
