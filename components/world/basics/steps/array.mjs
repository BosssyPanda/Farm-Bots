// Step 10 "A row of boxes" (id: array). 4 nests in a row on 1 long board with the name nests; each has a number plate (its index, 0 to 3)
// and holds 4, 7, 9 and 3 eggs. The board slides in, the nests drop on it from left to right, then the number plates flip up one by one.
// Pick step: the player clicks a nest (a spot's id is the index as text, "0" to "3"); a wrong one answers say.n = the index it has.
const COUNTS = [4, 7, 9, 3]; // int[] nests = {4, 7, 9, 3};
const CX = -0.2;
const PITCH = 2.35;
const NEST_S = 2.0;
const BOARD_LEN = 9.6;
const BOARD_TOP = 0.42;
const PLATE_Z = 2.15;

// Rows of eggs (back to front) for each count, as the number of eggs per row.
const ROWS = { 3: [2, 1], 4: [2, 2], 7: [3, 2, 2], 9: [3, 3, 3] };

export function createStep(ctx) {
  const { kit: k, bossy, step } = ctx;
  const { THREE, EASE } = k;
  const options = step.try.options; // ["0", "1", "2", "3"]
  let ready = false;
  let solved = false;
  let flying = 0;

  // the long board (darker than the bench so the nests stand out) and the banner with its name
  const board = k.grp('board');
  board.add(
    k.mk((b) => {
      const x0 = -BOARD_LEN / 2;
      const x1 = BOARD_LEN / 2;
      b.box(x0, 0, -1.2, x1, BOARD_TOP - 0.06, 1.2, k.col(0x4a2e1d, 0.02));
      for (let i = 0; i < 6; i++) b.box(x0 + 0.1, BOARD_TOP - 0.06, -1.2 + i * 0.4 + 0.02, x1 - 0.1, BOARD_TOP, -1.2 + (i + 1) * 0.4 - 0.02, k.col([0x7a4a2c, 0x86542f, 0x6f4328][i % 3], 0.04));
      b.box(x0, 0, 1.0, x1, BOARD_TOP + 0.1, 1.2, k.col(0x3a2618, 0.02));
      b.box(x0, 0, -1.2, x0 + 0.2, BOARD_TOP + 0.1, 1.2, k.col(0x3a2618, 0.02));
      b.box(x1 - 0.2, 0, -1.2, x1, BOARD_TOP + 0.1, 1.2, k.col(0x3a2618, 0.02));
    }),
  );
  board.add(k.blob(0, 0.2, BOARD_LEN + 1.4, 3.4, 0.7, { parent: null }));
  board.position.set(CX, 0, 0);
  board.visible = false;
  const banner = k.hangingBoard('nests', 2.2, 0.9, { x: CX - 2.2, z: -1.0, chain: 2.6, mono: true });
  banner.root.visible = false;

  const nests = COUNTS.map((n, i) => {
    const x = CX + (i - 1.5) * PITCH;
    const nest = k.nest({ x, y: BOARD_TOP, z: 0, s: NEST_S });
    const eggs = [];
    const rows = ROWS[n];
    rows.forEach((cnt, r) => {
      const z = rows.length === 1 ? 0 : -0.28 + (0.56 * r) / (rows.length - 1);
      for (let c = 0; c < cnt; c++) {
        const ex = (c - (cnt - 1) / 2) * 0.3;
        const e = k.egg({ parent: nest.root, x: ex, y: 0.1 + (rows.length - 1 - r) * 0.035, z });
        e.root.scale.setScalar(0.8);
        eggs.push(e.root);
      }
    });
    nest.root.visible = false;
    const plate = k.plate(String(i), 1.0, 0.9, { bg: '#FAF4E6', mono: true, size: 0.6, bodyHex: 0x4a3323, x, z: PLATE_Z });
    plate.root.rotation.x = -Math.PI / 2; // lies flat until it flips up
    plate.root.visible = false;
    const hit = k.hit(String(i), String(i), () => new THREE.Box3(new THREE.Vector3(x - 0.95, 0, -0.9), new THREE.Vector3(x + 0.95, 1.8, PLATE_Z + 0.3)), 0);
    return { i, x, nest, eggs, plate, hit };
  });

  async function intro() {
    flying++;
    bossy.look({ x: CX, y: 1.0, z: 0.5 });
    board.position.x = CX + 10;
    board.visible = true;
    await k.slide(board, { x: CX }, { duration: 0.7, ease: EASE.outCubic });
    k.puff(CX - 3, BOARD_TOP, 1.2, 5);
    k.drop(banner.root, { from: 3, duration: 0.5 });
    for (const n of nests) {
      bossy.look({ x: n.x, y: 1.0, z: 0.5 });
      await k.drop(n.nest.root, { from: 3.4, duration: 0.5, squash: 0.1 });
    }
    for (const n of nests) {
      n.plate.root.visible = true;
      await k.swing(n.plate.root, { x: -0.18 }, { duration: 0.45 });
      k.squash(n.plate.root, 0.08, 0.2);
      await k.wait(0.1);
    }
    await k.wait(0.3);
    flying--;
    ready = true;
    bossy.idle();
  }

  return {
    enter: () => intro(),
    update() {},
    spots: () => (ready && !solved ? nests.map((n) => n.hit) : []),
    act(id) {
      if (!ready) return { result: 'more' };
      const n = nests.find((x) => String(x.i) === id);
      if (!n || !options.includes(id)) throw new Error(`array step: no spot "${id}"`);
      if (solved) return { result: 'more' };
      bossy.look({ x: n.x, y: 1.0, z: 0.8 });
      if (id !== step.try.answer) {
        flying++;
        k.shake(n.nest.root, { amp: 0.12, axis: 'z' }).then(() => flying--);
        return { result: 'wrong', say: { n: id } };
      }
      solved = true;
      flying++;
      const hops = n.eggs.map((e, j) => k.wait(j * 0.05).then(() => k.hop(e, { y: e.position.y }, { h: 0.45, duration: 0.4, land: false })));
      Promise.all([k.glow(n.nest.root, { w: 3.2, d: 2.8 }), bossy.cheer(1.2), ...hops]).then(() => {
        flying--;
        bossy.idle();
      });
      return { result: 'right' };
    },
    code: () => step.java ?? null,
    busy: () => !ready || flying > 0,
    dispose() {
      bossy.idle();
    },
  };
}
