// Step 9 "Write a variable" (id: write). The approved pose "line" of the workbench scene, brought over and alive.
// Rail 1 holds `int eggs = 5;` as 5 coloured blocks with tags; while the blocks clack on, the box eggs builds itself: the type gives it
// a band of its colour, the name puts the plate on, = opens the lid, the value drops in, ; claps the lid shut (the example box eggs then peeks
// open again so its value can be read; the player's box weight stays shut, so it does not hide eggs). Rail 2 has 5 empty slots, and 5 loose blocks lie on a tray. Build step: the player presses a loose block
// (a spot's id is the block's text); the right one hops into the next slot and the box `weight` builds itself the same way.
// act() answers 'more' for a right block that is not the last, 'right' for the last, 'wrong' with say.at = the place that was asked.
// Coordinates inside R are the ones of the approved scene (the bench top is y = 0); R shifts them into the step group.
const RX = -5.1;
const R1Z = -1.15;
const R2Z = 1.55;
const TRAY_Z = 3.38;
const CX = 3.75; // x of both boxes
const LINE1 = [['int', 'type'], ['eggs', 'name'], ['=', 'eq'], ['5', 'value'], [';', 'end']];
const TAGS = ['type', 'name', 'put in', 'value', 'end'];
const RAIL_TOP = 0.24;
const TILE_H = 0.8;

export function createStep(ctx) {
  const { kit: k, bossy, step } = ctx;
  const { THREE, KIND, EASE } = k;
  const answer = step.try.answer; // ['double', 'weight', '=', '2.5', ';']
  const kinds = ['type', 'name', 'eq', 'value', 'end'];
  const R = k.grp('write');
  // the whole line is drawn 10% smaller, its left end where it was, so that the box at the right end stays inside the window
  const SC = 0.9;
  R.scale.setScalar(SC);
  R.position.set(-5.3 + 5.1 * SC, 0, -0.65);
  let ready = false;
  let cursor = 0; // the place the player has to fill next
  let flying = 0;
  let solved = false;

  // ---------------------------------------------------------------- the boxes, built block by block
  const CW = 2.5;
  const CD = 1.8;
  const makeBox = (name, z, lift = 0) => {
    const crate = k.crate(name, { parent: R, x: CX, z, open: false, lift });
    crate.vg = k.grp('value', crate.frame);
    crate.vg.position.y = -0.75;
    crate.namePlate = crate.frame.children.find((c) => c.name === 'plate');
    crate.namePlate.visible = false;
    crate.band = k.box(CW + 0.04, 0.16, 0.08, KIND.type.hex, { parent: crate.frame, y: 0.7, z: CD / 2 + 0.01 });
    crate.band.visible = false;
    return crate;
  };
  const putValue = (crate, text) => {
    const p = k.plate(text, 1.2, 0.95, { bg: '#78b052', fg: '#2B1D14', size: Math.min(0.64, 1.0 / (String(text).length * 0.62)), mono: true, bodyHex: 0x4a3323, parent: crate.vg, y: 0.5, z: -CD / 2 + 0.3 });
    p.root.rotation.x = -0.12;
    p.root.visible = false;
    return p;
  };
  const eggsBox = makeBox('eggs', R1Z - 0.2, 0.75);
  const weightBox = makeBox('weight', R2Z);
  eggsBox.value = putValue(eggsBox, '5');
  weightBox.value = putValue(weightBox, '2.5');
  eggsBox.root.visible = weightBox.root.visible = false;
  const openBox = (c) => Promise.all([c.open(), k.tween(c.vg.position, { y: 0 }, { duration: 0.3, ease: EASE.outBack })]);
  const shutBox = (c) => Promise.all([c.close(), k.tween(c.vg.position, { y: -0.75 }, { duration: 0.2 })]);
  /** What block i of a line does to its box. */
  const build = async (c, i, peek) => {
    flying++;
    if (i === 0) {
      c.band.visible = true;
      await k.drop(c.band, { from: 1.2, duration: 0.35, puff: false, squash: 0.05 });
    } else if (i === 1) {
      await k.drop(c.namePlate, { from: 1.4, duration: 0.45 });
    } else if (i === 2) {
      await openBox(c);
    } else if (i === 3) {
      await k.drop(c.value.root, { from: 2.4, duration: 0.5, puff: false });
    } else {
      await shutBox(c);
      if (peek) {
        await k.wait(0.35);
        await openBox(c);
      }
    }
    flying--;
  };

  // ---------------------------------------------------------------- rail 1: int eggs = 5;
  const L1 = k.layout(LINE1.map((t) => t[0]), RX);
  const endX = (L) => L[L.length - 1].c + L[L.length - 1].w / 2;
  const rail1 = k.rail(RX, endX(L1), R1Z, { parent: R });
  const tiles1 = LINE1.map(([t, kind], i) => k.tile(t, kind, { parent: R, x: L1[i].c, y: RAIL_TOP, z: R1Z }));
  tiles1.forEach((t) => (t.root.visible = false));
  rail1.root.visible = false;
  // tags behind the line, alternating height so they never touch
  const tagPlates = TAGS.map((word, i) => {
    const hi = i % 2 === 1;
    const up = RAIL_TOP + TILE_H + (hi ? 0.95 : 0.42);
    const w = word === 'put in' ? 1.5 : 1.3;
    const g = k.grp(`tag:${word}`, R);
    g.position.set(L1[i].c, 0, R1Z - 0.18);
    g.add(k.mk((b) => b.box(-0.03, RAIL_TOP + TILE_H, -0.04, 0.03, up + 0.1, 0.0, k.col(0x4a3323, 0.02)), k.M, false));
    const p = k.plate(word, w, 0.56, { bg: '#FFD27A', size: 0.3, bodyHex: 0x4a3323, parent: g, y: up, z: 0.03 });
    g.visible = false;
    return { g, p };
  });

  // ---------------------------------------------------------------- rail 2: the empty slots and the loose blocks
  const L2 = k.layout(answer, RX);
  const rail2 = k.rail(RX, endX(L2), R2Z, { parent: R });
  let slotsPart = null;
  const showSlots = (hot) => {
    slotsPart?.root.removeFromParent();
    slotsPart = k.slots(L2, R2Z, hot, { parent: R });
  };
  rail2.root.visible = false;
  // the tray: loose blocks in the order words.json gives them (answer not in order)
  const looseOrder = ['2.5', 'double', ';', 'weight', '='];
  const LW = looseOrder.map((t) => k.tileWidth(t));
  const trayW = LW.reduce((a, b) => a + b, 0) + 0.22 * (looseOrder.length - 1);
  const TX0 = -4.1;
  const tray = k.mk((b) => {
    const x0 = TX0 - 0.45;
    const x1 = TX0 + trayW + 0.45;
    b.box(x0, 0, TRAY_Z - 0.62, x1, 0.14, TRAY_Z + 0.5, k.col(0x6b4a2f, 0.03));
    b.box(x0, 0.14, TRAY_Z + 0.38, x1, 0.28, TRAY_Z + 0.5, k.col(0x8a6038, 0.03));
    b.box(x0, 0.14, TRAY_Z - 0.62, x1, 0.28, TRAY_Z - 0.5, k.col(0x8a6038, 0.03));
    b.box(x0, 0.14, TRAY_Z - 0.62, x0 + 0.12, 0.28, TRAY_Z + 0.5, k.col(0x8a6038, 0.03));
    b.box(x1 - 0.12, 0.14, TRAY_Z - 0.62, x1, 0.28, TRAY_Z + 0.5, k.col(0x8a6038, 0.03));
  });
  R.add(tray);
  tray.visible = false;
  let lx = TX0;
  const loose = looseOrder.map((t, i) => {
    const kind = kinds[answer.indexOf(t)];
    const x = lx + LW[i] / 2;
    lx += LW[i] + 0.22;
    const tile = k.tile(t, kind, { parent: R, x, y: 0.15, z: TRAY_Z, hot: true });
    tile.root.visible = false;
    tile.placed = false;
    tile.home = { x, z: TRAY_Z };
    return tile;
  });
  const halo = k.halo(TX0 + trayW / 2, TRAY_Z, trayW + 1.4, 2.0, { parent: R, y: 0.3 });
  halo.visible = false;
  const arrow = k.arrow(TX0 - 0.95, 0.65, TRAY_Z, Math.PI / 2, 0.5, { parent: R });
  arrow.visible = false;

  // ---------------------------------------------------------------- the intro: the blocks clack on while the box eggs builds itself
  async function intro() {
    const clack = async (i) => {
      const t = tiles1[i];
      bossy.look({ x: L1[i].c - 0.2, y: 1.2, z: R1Z });
      await k.drop(t.root, { from: 2.6, duration: 0.4, squash: 0.06 });
      build(eggsBox, i, true);
    };
    rail1.root.visible = true;
    await k.drop(eggsBox.root, { from: 4.5, duration: 0.5 });
    for (let i = 0; i < tiles1.length; i++) {
      await clack(i);
      if (i < 4) await k.wait(0.28);
    }
    for (const tg of tagPlates) {
      k.drop(tg.g, { from: 0.9, duration: 0.35, puff: false, squash: 0.05 });
      await k.wait(0.07);
    }
    await k.wait(0.5);
    bossy.look({ x: -1, y: 0.6, z: 2.2 });
    rail2.root.visible = true;
    showSlots(0);
    await k.drop(weightBox.root, { from: 4.5, duration: 0.5 });
    tray.visible = true;
    for (const t of loose) {
      k.drop(t.root, { from: 3.0, duration: 0.4, squash: 0.08 });
      await k.wait(0.1);
    }
    await k.wait(0.4);
    halo.visible = true;
    arrow.visible = true;
    ready = true;
    bossy.idle();
  }

  const boxOfLoose = (t) => () =>
    new THREE.Box3(new THREE.Vector3((t.root.position.x - t.w / 2 - 0.2) * SC + R.position.x, 0, (t.root.position.z - 0.5) * SC + R.position.z), new THREE.Vector3((t.root.position.x + t.w / 2 + 0.2) * SC + R.position.x, 1.15 * SC, (t.root.position.z + 0.5) * SC + R.position.z));

  return {
    enter: () => intro(),
    update() {},
    spots: () => (ready && !solved ? loose.filter((t) => !t.placed).map((t) => k.hit(t.text, t.text, boxOfLoose(t), 0)) : []),
    act(id) {
      if (!ready) return { result: 'more' };
      const t = loose.find((x) => x.text === id);
      if (!t) throw new Error(`write step: no spot "${id}"`);
      if (t.placed || solved) return { result: 'more' };
      bossy.look({ x: t.root.position.x - 0.2, y: 0.5, z: 2.8 });
      if (id !== answer[cursor]) {
        flying++;
        k.shake(t.root, { amp: 0.12, axis: 'z' }).then(() => flying--);
        return { result: 'wrong', say: { at: cursor } };
      }
      const i = cursor++;
      t.placed = true;
      t.setHot(false);
      flying++;
      k.hop(t.root, { x: L2[i].c, y: RAIL_TOP, z: R2Z }, { h: 1.6, duration: 0.65 }).then(() => {
        flying--;
        showSlots(cursor < answer.length ? cursor : -1);
        build(weightBox, i, false);
      });
      if (cursor < answer.length) return { result: 'more' };
      solved = true;
      halo.visible = false;
      arrow.visible = false;
      // The emptied tray stays in front of the box's name plate, so it leaves once the last tile has landed.
      k.wait(0.8).then(() => {
        tray.visible = false;
      });
      k.wait(1.8).then(() => {
        flying++;
        return Promise.all([k.glow(weightBox.root, { w: 3.6, d: 3 }), bossy.cheer(1.2)]).then(() => {
          flying--;
          bossy.idle();
        });
      });
      return { result: 'right' };
    },
    // the example line until the player has built theirs; then the line they built (their own blocks, in their order)
    code: () => (solved ? `${answer.slice(0, -1).join(' ')}${answer.at(-1)}` : step.java ?? null),
    busy: () => !ready || flying > 0,
    dispose() {
      bossy.idle();
    },
  };
}
