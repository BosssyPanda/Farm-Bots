// Ported as written from the founder-approved look sample (look-samples commit 3541bc7, blocky/islands/market/shopperRoutes.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// Where the seven shoppers of Market Town walk (metres; x east, z south). One entry per shopper, in the order of
// dress.cast.shoppers (town.js CAST_PLAN): baker, farmer, scarf, child, elder, tote, farmer. Point 0 of every route is the
// spot the shopper is placed on (taken from the scene at run time, so only its `look` is written here); the shopper then
// walks 0 -> 1 -> 2 -> 1 -> 0 -> ... (a ping-pong over the points), stops 2 to 5 s at each point and turns to face `look`.
//
// The points were chosen from the island plan with tools/market-demo-check.mjs: every straight segment keeps 0.28 m clear
// of every solid block, prop, plant and water cell, and stays at least 0.5 m outside the Sorting Row rectangle
// (STAGE.rect, x -9..9 and z 2..7). The same tool walks all seven routes together and checks nobody comes within 0.56 m of
// anybody else. If the plan changes, run it again.

const STALL = (i) => [-8.25 + 1.5 * i, 3.45]; // the number sign of stall i

export const SHOPPER_ROUTES = [
  // baker: west end of the plaza, then east along the front of the stalls
  { speed: 0.95, pts: [{ look: [-10.4, 6.2] }, { x: -8.6, z: 8.2, look: STALL(1) }, { x: -3.6, z: 8.6, look: STALL(3) }] },
  // farmer: talks with the baker, then walks up to stall 0
  { speed: 0.9, pts: [{ look: [-10.4, 7.2] }, { x: -10.1, z: 4.3, look: STALL(0) }] },
  // scarf: a short walk in the back lane behind the stalls
  { speed: 0.85, pts: [{ look: [-6.6, -6] }, { x: -8.4, z: -3.0, look: [-8.4, -7] }] },
  // child: down the short lane at the east end of the stalls and back
  { speed: 0.8, pts: [{ look: STALL(11) }, { x: 10.3, z: 6.4, look: STALL(11) }] },
  // elder: slow, between stall 11 and the donkey
  { speed: 0.7, pts: [{ look: STALL(11) }, { x: 10.1, z: 4.1, look: STALL(11) }, { x: 12.6, z: 4.6, look: [14.25, 2.25] }] },
  // tote: the lane behind the row houses
  { speed: 0.9, pts: [{ look: [7.6, -8] }, { x: 8.1, z: -5.95, look: [8.1, -9] }, { x: 11.6, z: -5.95, look: [11.6, -9] }] },
  // farmer by the fountain: along the west edge of the canal
  { speed: 0.9, pts: [{ look: [-8, 14.5] }, { x: -12.33, z: 13.98, look: [-8, 14.5] }, { x: -10.33, z: 15.98, look: [-8, 14.5] }] },
];

// Where the shoppers face when the win moment begins: the Sorting Row.
export const CHEER_LOOK = [0, 5.2];
