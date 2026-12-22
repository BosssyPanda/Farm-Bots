// Step 7 "Every value has a type" (id: types). A sort step: 5 baskets named after the 5 types, 5 value plates in front. The player
// clicks a value, then its basket. A right value hops in and the basket shakes happy; a wrong one bounces off the edge and lands
// back. The 5th right placement answers right; a wrong one answers wrong with say.value = the value, for its own wrong words.
// The 3 baskets with the long names stand at the back, the 2 with the short names in the gaps between them, further forward,
// so that no name plate hides behind another basket.
const BS = 0.85; // basket size
const BACK = [-4.3, -0.5, 3.3];
const FRONT = [-2.4, 1.4];
const BACK_Z = -1.4;
const FRONT_Z = 0.0;
const VAL_XS = [-3.6, -2.0, -0.4, 1.2, 2.8];
const VAL_Z = 2.5;
const PLATE_W = 1.45;
const PLATE_H = 0.85;
const LEAN = -0.32; // value plates lean back like a card

export function createStep(ctx) {
  const { kit: k, bossy, step } = ctx;
  if (!step) throw new Error('types step: words.json entry missing');
  const { THREE } = k;
  const pairs = Object.entries(step.try.pairs); // [value, type]
  const typeNames = [...new Set(pairs.map(([, t]) => t))];
  let ready = false;
  let selected = null;
  let moving = false;
  let flying = 0;
  const placed = new Set();

  const longNames = typeNames.filter((n) => n.length > 4);
  const shortNames = typeNames.filter((n) => n.length <= 4);
  if (longNames.length !== BACK.length || shortNames.length !== FRONT.length) throw new Error('types step: the baskets no longer fit the layout');
  const basketPos = (name) => (longNames.includes(name) ? { x: BACK[longNames.indexOf(name)], z: BACK_Z } : { x: FRONT[shortNames.indexOf(name)], z: FRONT_Z });
  const baskets = typeNames.map((name) => {
    const p = basketPos(name);
    const b = k.basket(name, { x: p.x, z: p.z, w: 2.0, d: 1.4, s: BS });
    return { name, b, p, hit: k.hit(name, name, new THREE.Box3(new THREE.Vector3(p.x - 1.0, 0, p.z - 0.7), new THREE.Vector3(p.x + 1.0, 1.7, p.z + 0.9)), 0.05) };
  });
  const values = pairs.map(([text, type], i) => {
    const home = { x: VAL_XS[i], z: VAL_Z };
    const plate = k.plate(text, PLATE_W, PLATE_H, { bg: '#78B052', fg: '#2B1D14', mono: true, size: 0.5, x: home.x, z: home.z });
    plate.root.rotation.x = LEAN;
    return { text, type, home, plate, hit: k.hit(text, text, new THREE.Box3(new THREE.Vector3(home.x - 0.85, 0, home.z - 0.3), new THREE.Vector3(home.x + 0.85, 1.2, home.z + 0.4)), 0.05) };
  });
  const halo = k.halo(0, 0, 2.0, 1.4, { y: 0.02 });
  halo.visible = false;
  for (const o of [...baskets.map((c) => c.b.root), ...values.map((v) => v.plate.root)]) o.visible = false;

  const stand = (v, on) => {
    halo.visible = on;
    if (on) halo.position.set(v.home.x, 0.02, v.home.z);
    return k.tween(v.plate.root.position, { y: on ? 0.38 : 0 }, { duration: 0.18 });
  };

  async function intro() {
    bossy.look({ x: 0, y: 1.5, z: 0 });
    for (const c of baskets) {
      k.drop(c.b.root, { from: 3.5, duration: 0.5 });
      await k.wait(0.16);
    }
    await k.wait(0.3);
    bossy.look({ x: 0, y: 0.6, z: VAL_Z });
    for (const v of values) {
      k.drop(v.plate.root, { from: 2.6, duration: 0.45, puff: false });
      await k.wait(0.14);
    }
    await k.wait(0.4);
    bossy.idle();
    ready = true;
  }

  const finish = (v, c) => {
    placed.add(v.text);
    const slot = { x: c.p.x, y: 0.62, z: c.p.z - 0.1 };
    k.scaleTo(v.plate.root, 0.6, { duration: 0.4 });
    return k.hop(v.plate.root, slot, { h: 1.3, duration: 0.6, land: false }).then(() => {
      if (k.dead) return;
      v.plate.root.rotation.x = -0.1;
      k.puff(slot.x, slot.y, slot.z, 3);
      return c.b.shake({ amp: 0.07 });
    });
  };
  const bounce = (v, c) =>
    k
      .hop(v.plate.root, { x: c.p.x, y: 1.5, z: c.p.z + 0.5 }, { h: 0.6, duration: 0.4, land: false })
      .then(() => k.hop(v.plate.root, { x: v.home.x, y: 0, z: v.home.z }, { h: 1.2, duration: 0.55 }));

  return {
    enter: () => intro(),
    update() {},
    spots: () => (ready ? [...values.filter((v) => !placed.has(v.text)).map((v) => v.hit), ...baskets.map((c) => c.hit)] : []),
    act(id) {
      if (!ready || moving) return { result: 'more' };
      const v = values.find((x) => x.text === id);
      if (v) {
        if (placed.has(v.text)) return { result: 'more' };
        if (selected && selected !== v) stand(selected, false);
        selected = v;
        stand(v, true);
        bossy.look({ x: v.home.x, y: 0.8, z: v.home.z });
        return { result: 'more' };
      }
      const c = baskets.find((x) => x.name === id);
      if (!c) throw new Error(`types step: no spot "${id}"`);
      if (!selected) return { result: 'more' };
      const cur = selected;
      selected = null;
      halo.visible = false;
      moving = true;
      flying++;
      bossy.look({ x: c.p.x, y: 0.8, z: c.p.z });
      if (cur.type !== c.name) {
        bounce(cur, c).then(() => {
          moving = false;
          flying--;
          bossy.idle();
        });
        return { result: 'wrong', say: { value: cur.text } };
      }
      const all = placed.size + 1 === values.length;
      finish(cur, c).then(async () => {
        if (all && !k.dead) await Promise.all([k.glow(baskets[0].b.root, { w: 2.6, d: 2 }), bossy.cheer(1.3)]);
        moving = false;
        flying--;
        bossy.idle();
      });
      return { result: all ? 'right' : 'more' };
    },
    code: () => null,
    busy: () => !ready || flying > 0 || moving,
    dispose() {
      bossy.idle();
    },
  };
}
