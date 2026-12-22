// The bell model, split out of buildings/clockTower.js (D11: the page's moving parts load it without the building script). Text moved as written.

// The bell, in blocks relative to the anchor `bell` (the pivot, under the yoke). body swings with the bell; the clapper
// is a second part so it can lag a little behind.
export const BELL = {
  body: [
    [-0.95, -1.3, -0.95, 0.95, -0.75, 0.95, 'brass'], // skirt
    [-0.98, -1.38, -0.98, 0.98, -1.26, 0.98, 'iron'], // lip
    [-0.65, -0.75, -0.65, 0.65, -0.4, 0.65, 'brass'], // waist
    [-0.35, -0.4, -0.35, 0.35, 0, 0.35, 'brass'], // crown
  ],
  clapper: [[-0.12, -1.65, -0.12, 0.12, -1.3, 0.12, 'iron']],
};
