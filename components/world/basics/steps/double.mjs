// Step 4 "Numbers with a point" (id: double). A pick step: a pumpkin lands on a scale that reads 2.5; the player clicks the
// price tag that holds a double.
const SX = -0.6; // the scale
const SZ = -0.6;
const SS = 1.35; // its size
const ROW_Z = 2.3; // the price tags in front
const TAG_XS = [-3.4, -0.6, 2.2];

export function createStep(ctx) {
  const { kit: k, bossy, step } = ctx;
  if (!step) throw new Error('double step: words.json entry missing');
  const { options, answer } = step.try;
  const reading = Number(answer); // the pumpkin weighs what the right tag says
  const angle = (v) => -(-135 + (v * 270) / 5) * (Math.PI / 180); // the kit's dial: 0 to 5 over 270 degrees
  let ready = false;
  let solved = false;
  let flying = 0;

  const scale = k.scale({ x: SX, z: SZ, s: SS });
  const pumpkin = k.pumpkin({ parent: scale.pan, y: 0.1 });
  const tags = options.map((text, i) => {
    const sign = k.sign(text, 1.7, 0.95, { x: TAG_XS[i], z: ROW_Z, post: 0.55, bg: '#FFD27A', mono: true, size: 0.56 });
    return { text, sign, hit: k.hit(text, text, new k.THREE.Box3(new k.THREE.Vector3(TAG_XS[i] - 1.0, 0, ROW_Z - 0.4), new k.THREE.Vector3(TAG_XS[i] + 1.0, 1.9, ROW_Z + 0.4)), 0.08) };
  });
  scale.root.visible = false;
  pumpkin.root.visible = false;
  tags.forEach((t) => (t.sign.root.visible = false));

  async function intro() {
    bossy.look({ x: SX, y: 2, z: SZ });
    await k.drop(scale.root, { from: 4, duration: 0.6 });
    for (const t of tags) {
      k.drop(t.sign.root, { from: 3, duration: 0.5 });
      await k.wait(0.18);
    }
    await k.wait(0.4);
    bossy.look({ x: SX, y: 2.8, z: SZ });
    // the pumpkin lands on the pan; the needle swings past 2 and settles on the reading
    pumpkin.root.position.y = 0.1;
    await k.drop(pumpkin.root, { from: 3.2, duration: 0.6, puff: false });
    if (k.dead) return;
    k.puff(SX, 2.9, SZ, 5);
    await k.tween(scale.needle.rotation, { z: angle(reading + 0.45) }, { duration: 0.8, ease: k.EASE.outCubic });
    await k.tween(scale.needle.rotation, { z: angle(reading) }, { duration: 0.7, ease: k.EASE.outBack });
    await k.wait(0.3);
    bossy.idle();
    ready = true;
  }

  return {
    enter: () => intro(),
    update() {},
    spots: () => (ready ? tags.map((t) => t.hit) : []),
    act(id) {
      if (!ready) return { result: 'more' };
      const t = tags.find((c) => c.text === id);
      if (!t) throw new Error(`double step: no spot "${id}"`);
      bossy.look({ x: t.sign.root.position.x, y: 0.8, z: ROW_Z });
      if (solved) return { result: id === answer ? 'right' : 'wrong' };
      if (id !== answer) {
        flying++;
        k.shake(t.sign.root, { amp: 0.12, axis: 'z' }).then(() => {
          flying--;
        });
        return { result: 'wrong' };
      }
      solved = true;
      flying++;
      Promise.all([k.glow(t.sign.root, { w: 2.4, d: 1.8 }), k.hop(pumpkin.root, {}, { h: 0.4, duration: 0.35 }), bossy.cheer(1.2)]).then(() => {
        flying--;
        bossy.idle();
      });
      return { result: 'right' };
    },
    code: () => step.java,
    busy: () => !ready || flying > 0,
    dispose() {
      bossy.idle();
    },
  };
}
