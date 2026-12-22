// Market Town's stage numbers, split out of town.js (D11: the page loads these without the island build, which only the island worker runs). Text moved as written; town.mjs re-exports it.

// ------------------------------------------------------------------------------------------------ the stage numbers
// Everything the scene needs to build the Sorting Row, in METRES (the stalls script fixes the x of every slot).
export const STAGE = {
  slots: 12,
  pitch: 1.5, // one booth is 1.5 m wide
  x0: -8.25, // centre of slot 0
  trayZ: 5.75, // centre of every tray: the price-stack zone runs z 4.5 .. 7 m, trays are 1.4 m deep
  rect: { x0: -9, z0: 2, x1: 9, z1: 7 }, // stalls (z 2 .. 4.5) and price stacks (4.5 .. 7)
  start: [5, 2, 7, 1, 8, 3, 6, 4, 2, 7, 5, 3], // the fixed starting order, in blocks of 0.5 m
  // sign anchors of the stalls script (blocks): sign_i = (-16.5 + 3 i, 3.55, 6.9)
  plate: { y: 1.775, z: 3.45 },
};
export const slotX = (i) => STAGE.x0 + STAGE.pitch * i;

// The Price Ledger cord: from the iron stub on ledger post 0 to the stub on post 1, 3.6 m up, sagging 0.12 m.
// Blocks. The 15 pennants hang from it (stage.js turns them into groups).
export const LEDGER = { a: [-17.5, 7.4, 6.5], b: [18.5, 7.4, 6.5], sag: 0.25, count: 15 };
export const catenary = (a, b, sag, s) => [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s - 4 * sag * s * (1 - s), a[2] + (b[2] - a[2]) * s];
export const ledgerPoint = (s) => catenary(LEDGER.a, LEDGER.b, LEDGER.sag, s);

