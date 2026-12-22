// Step 8 "A box with a name" (id: variable). 3 boxes with name plates and a value inside: eggs 5, gateOpen true, farmName with the
// name typed in step 6 (ctx.carry.farmName). A hen lays 1 egg: the 5 hops out and a 6 hops in; the name plate stays.
// Pick step: a spot's id is the option's text from words.json.
// Without a typed name (a player who reached this step from the word list) the farmName box shows "" (an empty String), not an
// invented name.
const CW = 2.2;
const CD = 1.8;
const XS = [-2.4, 0.4, 3.2];
const Z = 0.2;
const HEN_X = -4.1; // in front of the left crate, clear of the paper column

export function createStep(ctx) {
  const { kit: k, bossy, step } = ctx;
  const options = step.try.options; // ["eggs", "gateOpen", "farmName"]
  const typed = typeof ctx.carry?.farmName === 'string' ? ctx.carry.farmName : '';
  const values = { eggs: '5', gateOpen: 'true', farmName: `"${typed}"` };
  let ready = false;
  let solved = false;
  let flying = 0; // motions that must finish before the next intro part

  // One value plate that sits in a crate like the kit's own (leaning on the back wall, half above the rim) but as wide as its text needs.
  const makeValue = (crate, text) => {
    const len = String(text).length;
    const w = Math.min(CW - 0.3, Math.max(1.2, 0.5 + len * 0.26));
    const h = len > 7 ? 0.7 : 0.95;
    const size = Math.min(0.64, (w - 0.2) / (len * 0.62));
    const p = k.plate(text, w, h, { bg: '#78b052', fg: '#2B1D14', size, mono: true, bodyHex: 0x4a3323, parent: crate.vg, y: 0.5, z: -CD / 2 + 0.3 });
    p.root.rotation.x = -0.12;
    return p;
  };
  const crates = options.map((name, i) => {
    const crate = k.crate(name, { x: XS[i], z: Z, w: CW, d: CD, open: false });
    crate.vg = k.grp('value', crate.frame);
    crate.vg.position.y = -0.75; // sunk while the lid is shut
    crate.vp = makeValue(crate, values[name]);
    crate.root.visible = false;
    const hit = k.hit(name, name, () => new k.THREE.Box3(new k.THREE.Vector3(XS[i] - CW / 2 - 0.1, 0, Z - CD / 2 - 0.1), new k.THREE.Vector3(XS[i] + CW / 2 + 0.1, 1.9, Z + CD / 2 + 0.7)), 0);
    return { name, crate, hit };
  });
  const eggs = crates[0].crate;
  const HEN_Z = Z + 2.4;
  const hen = k.hen({ x: HEN_X, z: HEN_Z, s: 1.35 });
  hen.root.rotation.y = -Math.PI / 2; // looks left, tail to the crate
  hen.root.visible = false;
  const egg = k.egg({ x: HEN_X + 1.35, z: HEN_Z });
  egg.root.scale.setScalar(2.1);
  egg.root.visible = false;

  const openCrate = (c) => Promise.all([c.crate.open(), k.tween(c.crate.vg.position, { y: 0 }, { duration: 0.3, ease: k.EASE.outBack })]);

  async function layEgg() {
    flying++;
    bossy.look({ x: HEN_X, y: 1.0, z: HEN_Z });
    await k.wait(0.3);
    await hen.squat();
    egg.root.position.y = 0;
    await k.drop(egg.root, { from: 0.35, duration: 0.3, puff: true });
    await k.wait(0.25);
    await k.hop(egg.root, { x: XS[0], y: 1.25, z: Z + 0.2 }, { h: 1.6, duration: 0.75, land: false });
    await k.scaleTo(egg.root, 0.01, { duration: 0.18 });
    egg.root.visible = false;
    // the old value hops out, the new one drops in
    const old = eggs.vp;
    await k.hop(old.root, { x: old.root.position.x + 1.6, y: 2.4, z: old.root.position.z + 0.4 }, { h: 0.5, duration: 0.45, land: false });
    old.root.removeFromParent();
    eggs.vp = makeValue(eggs, '6');
    await k.drop(eggs.vp.root, { from: 2.4, duration: 0.5, puff: false });
    await k.squash(eggs.root, 0.05, 0.2);
    flying--;
    bossy.idle();
  }

  async function intro() {
    for (const c of crates) {
      bossy.look({ x: c.crate.root.position.x, y: 1.0, z: 0.5 });
      await k.drop(c.crate.root, { from: 4.5, duration: 0.55 });
    }
    hen.root.visible = true;
    k.drop(hen.root, { from: 2.5, duration: 0.45 });
    for (const c of crates) {
      openCrate(c);
      await k.wait(0.2);
    }
    await k.wait(0.45);
    ready = true;
    bossy.idle();
    await layEgg();
  }

  return {
    enter: () => intro(),
    update() {},
    spots: () => (ready ? crates.map((c) => c.hit) : []),
    act(id) {
      if (!ready) return { result: 'more' };
      const c = crates.find((x) => x.name === id);
      if (!c) throw new Error(`variable step: no spot "${id}"`);
      if (solved) return { result: id === step.try.answer ? 'right' : 'wrong' };
      bossy.look({ x: c.crate.root.position.x, y: 1.0, z: 0.5 });
      if (id !== step.try.answer) {
        flying++;
        k.shake(c.crate.root, { amp: 0.06, axis: 'z' }).then(() => flying--);
        return { result: 'wrong' };
      }
      solved = true;
      flying++;
      Promise.all([k.glow(c.crate.root, { w: 3.6, d: 3 }), bossy.cheer(1.2)]).then(() => {
        flying--;
        bossy.idle();
      });
      return { result: 'right' };
    },
    code: () => null,
    busy: () => !ready || flying > 0,
    dispose() {
      bossy.idle();
    },
  };
}
