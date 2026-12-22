// Adapted from the founder-approved look sample (look-samples commit 587a904, blocky/islands/harbor/index.js, its build half). Changes: D0, DH3. To re-sync: copy the sample's index.js again and re-apply the named changes.
// DH3: the sample's createWorld built the island on the page; here the build runs in the island worker (no three): this module is the
//      first part of createWorld (the plan with the real building scripts, then island.finish(meshWorld)) and returns what the page needs
//      beside the meshes: the plan's result, and the calls of the six standing buoys (the plan draws them without their parts; moveParts
//      draws the movable ones in the same places). The page half is world.mjs.

import { meshWorld } from '../../voxels-core.mjs';
import { buildIsland } from './plan.mjs';
import * as craneB from './buildings/crane.mjs';
import * as warehouseB from './buildings/warehouse.mjs';
import * as harbourmasterB from './buildings/harbourmaster.mjs';
import * as netloftB from './buildings/netloft.mjs';
import * as kioskB from './buildings/kiosk.mjs';
import * as containersB from './buildings/containers.mjs';
import * as stageB from './buildings/stage_dock.mjs';
import * as propsB from './buildings/props_harbor.mjs';

// DH6: the lantern light of the voxel world the page's movable parts read (moveParts.js bakes it per box at build time, from
// island.world.lightAt). The page has no voxel world, so every lit cell in the band the parts stand in is sent as one number:
// (world index << 8) | (warm << 4) | cool, ascending by index (so the page finds a cell by binary search). Cells not listed are dark.
// Measured: the parts ask only for cells at block heights -2 to 26.
export const LIGHT_BAND = Object.freeze({ yMin: -3, yMax: 30 });
export function packLight(world, { yMin, yMax } = LIGHT_BAND) {
  const { ox, oy, oz, nx, ny, nz } = world;
  const out = [];
  for (let y = Math.max(oy, yMin); y <= Math.min(oy + ny - 1, yMax); y++) {
    for (let z = oz; z < oz + nz; z++) {
      for (let x = ox; x < ox + nx; x++) {
        const i = world.index(x, y, z);
        const warm = world.warm[i];
        const cool = world.cool[i];
        if (warm || cool) out.push(((i << 8) | (warm << 4) | cool) >>> 0);
      }
    }
  }
  return { ox, oy, oz, nx, ny, nz, packed: Uint32Array.from(out) };
}

export function buildHarbor() {
  // The plan draws no movable parts ({ parts: false }): moveParts.js draws them. The six buoys the plan stands on the quay are the
  // one exception: its props.buoy draws them as blocks unless told not to, so the call is wrapped (parts: false) and recorded, and
  // moveParts.js stands the movable buoys in the same places.
  const buoyCalls = [];
  const props = {
    ...propsB,
    buoy: (kit, at, o = {}) => {
      buoyCalls.push({ x: at.x, z: at.z, lit: !!o.lit });
      return propsB.buoy(kit, at, { ...o, parts: false });
    },
  };
  const island = buildIsland({
    crane: craneB.build,
    warehouse: warehouseB.build,
    harbourmaster: harbourmasterB.build,
    netloft: netloftB.build,
    kiosk: kioskB.build,
    containers: { stack: containersB.stack, crate: containersB.crate },
    stageDock: stageB.build,
    props,
  });
  island.finish(meshWorld);
  return { island, buoyCalls };
}
