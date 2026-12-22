// Step 5 "1 letter" (id: char). A key step: a pole with a big empty cloth flag, low. Any letter key sends the flag shooting up,
// it snaps open and shows the letter; the code line shows the same letter between single quotes. Other keys answer wrong.
const PX = -0.7; // the pole: next to Bossy (who pulls its rope), and clear of the hanging lantern
const PZ = 0.5;
const PS = 1.5; // its size
const H = 3.4;
const FLAG_LOW = 0.7;
const LETTER = /^\p{L}$/u;

export function createStep(ctx) {
  const { kit: k, bossy, step } = ctx;
  if (!step) throw new Error('char step: words.json entry missing');
  let ready = false;
  let letter = null;
  let flying = 0;
  let up = false;
  let queue = Promise.resolve();

  const pole = k.flagpole({ x: PX, z: PZ, h: H, s: PS });
  const cloth = pole.flag.children[0];
  cloth.scale.x = 1; // starts open and empty: a big blank flag low on the pole
  const lowY = FLAG_LOW;
  const highY = H - pole.flagH - 0.25;
  // the rope beside the pole: its handle goes down while the flag goes up
  const rope = k.mk((b) => b.box(-0.03, 0.4, -0.03, 0.03, H * PS - 0.2, 0.03, k.col(0xc8a870, 0.03)), k.M, false);
  rope.position.set(PX - 0.55, 0, PZ + 0.15);
  k.group.add(rope);
  const handle = k.box(0.2, 0.36, 0.2, 0xd9482e, { parent: k.group, x: PX - 0.55, z: PZ + 0.15 });
  const syncHandle = () => {
    const p = (pole.flag.position.y - lowY) / (highY - lowY);
    handle.position.y = 3.6 - 2.6 * Math.min(1, Math.max(0, p));
  };
  syncHandle();
  for (const o of [pole.root, rope, handle]) o.visible = false;

  async function intro() {
    bossy.look({ x: PX, y: 2.5, z: PZ });
    await k.drop(pole.root, { from: 4.5, duration: 0.65 });
    rope.visible = handle.visible = true;
    await k.wait(0.3);
    bossy.idle();
    ready = true;
  }

  async function raiseTo(ch) {
    flying++;
    try {
      const target = () => ({ x: handle.position.x, y: handle.position.y, z: handle.position.z });
      bossy.point(target());
      if (!up) {
        up = true;
        await k.tween(cloth.scale, { x: 0.2 }, { duration: 0.12 });
        pole.label.set(ch);
        await k.tween(pole.flag.position, { y: highY }, { duration: 0.7, ease: k.EASE.outCubic, onUpdate: syncHandle });
      } else {
        await k.tween(cloth.scale, { x: 0.2 }, { duration: 0.12 });
        pole.label.set(ch);
      }
      syncHandle();
      bossy.point(null);
      await k.tween(cloth.scale, { x: 1 }, { duration: 0.45, ease: k.EASE.outBack });
      await k.squash(pole.flag, 0.04, 0.2);
    } finally {
      flying--;
      if (!flying) {
        bossy.point(null);
        bossy.idle();
      }
    }
  }

  return {
    enter: () => intro(),
    update(dt, t) {
      if (flying) bossy.point({ x: handle.position.x, y: handle.position.y, z: handle.position.z });
      if (up && !flying && !ctx.reduced) cloth.rotation.y = Math.sin(t * 2.2) * 0.05; // a breeze
    },
    spots: () => [],
    act(id, data) {
      if (!ready) return { result: 'more' };
      if (id !== 'key') throw new Error(`char step: no spot "${id}"`);
      const key = data && typeof data === 'object' ? String(data.key ?? '') : '';
      if (!LETTER.test(key)) return { result: 'wrong' };
      letter = key;
      queue = queue.then(() => (k.dead ? null : raiseTo(key)));
      return { result: 'right' };
    },
    code: () => (letter === null ? step.java : `'${letter}'`),
    busy: () => !ready || flying > 0,
    dispose() {
      bossy.point(null);
      bossy.idle();
    },
  };
}
