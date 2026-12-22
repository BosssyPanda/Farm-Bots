// Archive Tower's build, assembled (D19, not in the look sample, where index.js did this on the page): the plan (plan.mjs) with the real
// building scripts for option B (the tower of stacked books, the founder's pick), meshed. No three.js in here: it runs in the island worker.
// The landmark is built without its movable parts (the clock's hands, the bookmark ribbon, the lamp's flame, the owl) and the Index House with
// every drawer shut, and the Press House without its platen: the world draws those as parts that move (D22, D23).
import { meshWorld } from '../../voxels-core.mjs';
import { buildIsland } from './plan.mjs';
import * as hallB from './buildings/readingHall.mjs';
import * as cottageB from './buildings/scribeCottage.mjs';
import * as indexB from './buildings/indexHouse.mjs';
import * as pressB from './buildings/pressHouse.mjs';
import * as towerB from './buildings/towerBooks.mjs';

export function buildArchiveTower() {
  const island = buildIsland(
    {
      tower: (kit, at, o) => towerB.build(kit, at, { ...o, parts: false }),
      readingHall: hallB.build,
      scribeCottage: cottageB.build,
      indexHouse: (kit, at, o) => indexB.build(kit, at, { ...o, open: null }),
      pressHouse: (kit, at, o) => pressB.build(kit, at, { ...o, platen: false }),
    },
    { option: 'B' },
  );
  return island.finish(meshWorld);
}
