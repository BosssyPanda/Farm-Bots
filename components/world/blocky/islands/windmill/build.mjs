// Windmill Works' build, run inside the island worker (new file, not in the look sample): the plan with the real building scripts (buildIsland),
// meshed, plus the data the page's world needs: where things are (anchors), the lantern light each movable model takes at its rest place
// (partsLight.mjs), and the islets' glows. No three.js: it runs in the worker and in Node. Units: blocks (0.5 m) unless a name says metres.
import { buildIsland } from './plan.mjs';
import * as tower from './buildings/towermill.mjs';
import * as granary from './buildings/granary.mjs';
import * as forge from './buildings/forge.mjs';
import * as cottage from './buildings/cottage.mjs';
import { litModel, waterWheel } from './partsLight.mjs';
import { MILL_CAT, MILL_CAT_STRETCH, GOOSE, GOOSE_FLAP, MOUSE, catPlace, SWIMMERS, BANK_GEESE, MOUSE_ROUTES } from './creatures.mjs';
import { STAGE_LIGHT_SPOTS } from './stageParts.mjs';

const BLOCK = 0.5;

/** `meshWorld` is voxels-core's. Returns the finished plan (island, islets with meshes) and the page's data. */
export function buildWindmill(meshWorld) {
  const island = buildIsland({
    tower: tower.build,
    granary: granary.build,
    forge: forge.build,
    cottage: cottage.build,
    wheelwright: cottage.wheelwright,
    bakehouse: cottage.bakehouse,
  });
  island.finish(meshWorld);
  const A = island.kit.anchors;
  const world = island.world;
  const at = (a) => [a[0] * BLOCK, a[1] * BLOCK, a[2] * BLOCK];
  const towerOrigin = [A.tower[0] * BLOCK, 0, A.tower[2] * BLOCK];
  const perch = catPlace(A.catPerch);
  const lit = {
    landmark: litModel(world, tower.TOWER_PARTS, towerOrigin),
    wheel: litModel(world, waterWheel(), at(A.wheel)),
    cat: litModel(world, MILL_CAT, perch),
    catStretch: litModel(world, MILL_CAT_STRETCH(), perch),
    goose: litModel(world, GOOSE, [SWIMMERS[0][0], -0.15, SWIMMERS[0][1]]),
    gooseFlap: litModel(world, GOOSE_FLAP(), [SWIMMERS[0][0], -0.15, SWIMMERS[0][1]]),
    mouse: litModel(world, MOUSE, MOUSE_ROUTES[0][0]),
  };
  // the stage's movable parts take one light per zone: the mean of the baked light over the zone's spots (stageParts.mjs)
  const stageLight = {};
  for (const [zone, spots] of Object.entries(STAGE_LIGHT_SPOTS)) {
    let warm = 0;
    let cool = 0;
    for (const [x, y, z] of spots) {
      const [w, c] = world.lightAt(Math.floor(x), Math.floor(y), Math.floor(z));
      warm += w;
      cool += c;
    }
    stageLight[zone] = [warm / spots.length, cool / spots.length];
  }
  void BANK_GEESE;
  return { island, lit, stageLight, towerOrigin };
}
