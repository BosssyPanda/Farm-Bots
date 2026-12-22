// What a run draws on the Observatory's Data Board (D19, written for the game: the sample's board is still). A dark screen stands 0.1 m in
// front of the board's pegs, over the baked sample points, and carries the readout: the 16 x 8 grid of pegs of the sample's scatter plot
// (stage.mjs boardPeg: x = (-11.5 + col) * 0.5, y = (1.5 + row) * 0.5, in metres) and one 0.34 m block per shown cell (a cell may sit `shift` metres east of its peg). Pure drawing: which
// cells to show is decided by components/world/islands/observatory/boardData.ts from the run's own data, never here.
//
//   board.show(on)                  the screen and its pegs (the baked sample points are behind it)
//   board.set(cells, animate)       cells [{ col 0..15, row 0..7, tone 0..4 }]: each pops in 0.03 s after the one before; replaces what was shown
//   board.sink(animate)             what is shown shrinks away in 0.35 s (at once when not animated)
//   board.update(dt, t)  board.busy  board.count  board.dispose()
// tones: 0 wheat gold, 1 data blue, 2 red, 3 aurora (a returned value), 4 starlight.

import * as THREE from 'three';

export const BOARD_COLS = 16;
export const BOARD_ROWS = 8;
const MAX_CELLS = BOARD_COLS * BOARD_ROWS;
const PANEL = { x0: -6.0, x1: 1.9, y0: 0.55, y1: 4.2, z: -4.1 };
const CUBE = 0.34;
const CUBE_Z = -3.95;
const POP_SECONDS = 0.22;
const POP_GAP_SECONDS = 0.03;
const SINK_SECONDS = 0.35;
const TONE_HEX = [0xe0b04e, 0x4a8fe0, 0xe0653c, 0x5fe0c0, 0xcfe0ff];
const GLOW = 1.8;

const easeOutBack = (t) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2;
const pegX = (col) => (-11.5 + col) * 0.5;
const pegY = (row) => (1.5 + row) * 0.5;

export function createBoardReadout({ scene }) {
  const group = new THREE.Group();
  group.name = 'board-readout';
  group.visible = false;
  scene.add(group);

  const panel = new THREE.Mesh(
    new THREE.PlaneGeometry(PANEL.x1 - PANEL.x0, PANEL.y1 - PANEL.y0),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0x1b2147).multiplyScalar(0.8), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  );
  panel.position.set((PANEL.x0 + PANEL.x1) / 2, (PANEL.y0 + PANEL.y1) / 2, PANEL.z);
  panel.userData.noPick = true;
  group.add(panel);

  const dummy = new THREE.Object3D();
  const pegs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.07, 0.04), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x5a6cb0).multiplyScalar(0.9) }), MAX_CELLS);
  for (let col = 0; col < BOARD_COLS; col++) {
    for (let row = 0; row < BOARD_ROWS; row++) {
      dummy.position.set(pegX(col), pegY(row), PANEL.z + 0.03);
      dummy.updateMatrix();
      pegs.setMatrixAt(col * BOARD_ROWS + row, dummy.matrix);
    }
  }
  pegs.userData.noPick = true;
  group.add(pegs);

  const cubes = new THREE.InstancedMesh(new THREE.BoxGeometry(CUBE, CUBE, CUBE), new THREE.MeshBasicMaterial({ color: 0xffffff }), MAX_CELLS);
  cubes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  cubes.setColorAt(0, new THREE.Color(1, 1, 1));
  cubes.instanceColor.setUsage(THREE.DynamicDrawUsage);
  cubes.count = 0;
  cubes.frustumCulled = false;
  cubes.userData.noPick = true;
  cubes.renderOrder = 4;
  group.add(cubes);

  let clock = 0;
  /** @type {{ col: number, row: number, tone: number, shift: number, t0: number }[]} */
  let shown = [];
  let sinkAt = -1;
  const colour = new THREE.Color();

  function write() {
    cubes.count = shown.length;
    shown.forEach((cell, i) => {
      colour.setHex(TONE_HEX[cell.tone] ?? TONE_HEX[0]).multiplyScalar(GLOW);
      cubes.setColorAt(i, colour);
    });
    if (cubes.instanceColor) cubes.instanceColor.needsUpdate = true;
  }

  function scaleOf(cell) {
    let k = Math.min(1, Math.max(0, (clock - cell.t0) / POP_SECONDS));
    k = k <= 0 ? 0 : k >= 1 ? 1 : easeOutBack(k);
    if (sinkAt >= 0) k *= Math.max(0, 1 - (clock - sinkAt) / SINK_SECONDS);
    return k;
  }

  function layout() {
    shown.forEach((cell, i) => {
      const k = scaleOf(cell);
      dummy.position.set(pegX(cell.col) + cell.shift, pegY(cell.row), CUBE_Z + cell.tone * 0.01);
      dummy.scale.setScalar(Math.max(1e-4, k));
      dummy.updateMatrix();
      cubes.setMatrixAt(i, dummy.matrix);
    });
    cubes.instanceMatrix.needsUpdate = true;
  }

  return {
    group,
    show(on) {
      group.visible = on;
      if (!on) {
        shown = [];
        sinkAt = -1;
        cubes.count = 0;
      }
    },
    set(cells, animate) {
      sinkAt = -1;
      shown = cells.slice(0, MAX_CELLS).map((cell, i) => ({ col: cell.col, row: cell.row, tone: cell.tone, shift: cell.shift || 0, t0: animate ? clock + i * POP_GAP_SECONDS : clock - POP_SECONDS }));
      group.visible = true;
      write();
      layout();
    },
    sink(animate) {
      if (!animate) {
        shown = [];
        cubes.count = 0;
        sinkAt = -1;
        return;
      }
      sinkAt = clock;
    },
    update(dt) {
      clock += dt;
      if (sinkAt >= 0 && clock - sinkAt >= SINK_SECONDS) {
        shown = [];
        cubes.count = 0;
        sinkAt = -1;
      }
      if (shown.length > 0) layout();
    },
    get busy() {
      if (sinkAt >= 0) return true;
      return shown.some((cell) => clock - cell.t0 < POP_SECONDS);
    },
    get count() {
      return shown.length;
    },
    get shown() {
      return group.visible;
    },
    dispose() {
      group.removeFromParent();
    },
  };
}
