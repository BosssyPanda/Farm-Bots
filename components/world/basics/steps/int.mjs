// Step 3 "Whole numbers" (id: int). A count step: the player clicks the hen; each click lays 1 egg into the next hollow of the
// tray and the number board flips up by 1. The 5th click answers right. Eggs are laid one after the other (a queue).
const HEN_X = -4.1;
const HEN_Z = 1.3;
const BOX_H = 1.0;
const TRAY_X = 0.9;
const TRAY_Z = 1.5;
const EGG_S = 1.7; // eggs are enlarged so that they read at 1440 px
const EGG_R = 0.25 * EGG_S; // an egg is 0.5 * EGG_S high: its pivot sits in its middle so that it rolls

export function createStep(ctx) {
  const { kit: k, bossy, step } = ctx;
  if (!step) throw new Error('int step: words.json entry missing');
  const target = step.try.target;
  let ready = false;
  let clicks = 0;
  let laid = 0;
  let queue = Promise.resolve();
  let flying = 0;

  // the hen on her box
  const stand = k.grp('stand');
  k.box(1.9, BOX_H, 1.7, 0xa5784a, { parent: stand, x: HEN_X, z: HEN_Z });
  k.box(2.1, 0.12, 1.9, 0x8a6038, { parent: stand, x: HEN_X, y: BOX_H, z: HEN_Z }); // lid board
  k.box(2.0, 0.1, 0.1, 0x5e4129, { parent: stand, x: HEN_X, y: 0.45, z: HEN_Z + 0.88 }); // a slat
  const hen = k.hen({ x: HEN_X, y: BOX_H + 0.12, z: HEN_Z, s: 1.6 });
  // the nest tray with 5 hollows and the number board behind it
  const tray = k.tray(target, { x: TRAY_X, z: TRAY_Z, gap: 1.2 });
  const board = k.flipBoard(0, { x: TRAY_X - 2.2, z: -0.8, post: 1.0, w: 2.1, h: 1.6, size: 1.15 });
  const hollowX = (i) => TRAY_X + tray.hollow(i).x;
  const arrow = k.arrow(HEN_X, BOX_H + 3.0, HEN_Z, 0, 0.6);
  for (const o of [stand, hen.root, tray.root, board.root, arrow]) o.visible = false;

  async function intro() {
    bossy.look({ x: HEN_X, y: 2, z: HEN_Z });
    await k.drop(stand, { from: 3.5, duration: 0.5 });
    await k.drop(hen.root, { from: 3.5, duration: 0.6 });
    bossy.look({ x: TRAY_X, y: 0.5, z: TRAY_Z });
    await k.drop(tray.root, { from: 3.5, duration: 0.55 });
    await k.drop(board.root, { from: 3.5, duration: 0.55 });
    await k.wait(0.3);
    bossy.idle();
    arrow.visible = true;
    ready = true;
  }

  async function layEgg(i) {
    flying++;
    try {
      bossy.look({ x: hollowX(i), y: 0.6, z: TRAY_Z });
      const sq = hen.squat();
      await k.wait(0.12);
      // the egg pops out in front of the hen, hops to the tray's start and rolls to its hollow
      const pv = k.grp('egg');
      const egg = k.egg({ parent: pv, y: -EGG_R, s: EGG_S });
      pv.position.set(HEN_X + 0.2, BOX_H + 0.12 + 0.45 + EGG_R, HEN_Z + 0.9);
      pv.scale.setScalar(0.01);
      await k.scaleTo(pv, 1, { duration: 0.22 });
      const startX = hollowX(0) - 0.9;
      await k.hop(pv, { x: startX, y: 0.4 + EGG_R, z: TRAY_Z }, { h: 0.9, duration: 0.55, land: false });
      await sq;
      await k.roll(pv, { x: hollowX(i) }, { duration: 0.25 + 0.17 * (hollowX(i) - startX), radius: EGG_R });
      pv.position.y = 0.25 + EGG_R;
      await k.tween(pv.rotation, { x: 0, z: 0 }, { duration: 0.15 });
      k.puff(hollowX(i), 0.3, TRAY_Z, 3);
      await k.squash(pv, 0.12, 0.2);
      laid = i + 1;
      board.flip(laid);
      return egg;
    } finally {
      flying--;
    }
  }

  return {
    enter: () => intro(),
    update() {},
    spots: () => (ready ? [k.hit('hen', 'hen', new k.THREE.Box3(new k.THREE.Vector3(HEN_X - 1.2, 0, HEN_Z - 1.0), new k.THREE.Vector3(HEN_X + 1.2, BOX_H + 3.0, HEN_Z + 1.0)), 0.1)] : []),
    act(id) {
      if (!ready) return { result: 'more' };
      if (id !== 'hen') throw new Error(`int step: no spot "${id}"`);
      k.hideArrows();
      arrow.visible = false;
      if (clicks >= target) {
        hen.peck();
        return { result: 'right' };
      }
      const i = clicks++;
      queue = queue.then(() => (k.dead ? null : layEgg(i)));
      if (clicks < target) return { result: 'more' };
      queue = queue.then(async () => {
        if (k.dead) return;
        await Promise.all([k.glow(tray.root, { w: 7.4, d: 2.4 }), bossy.cheer(1.2)]);
        bossy.idle();
      });
      return { result: 'right' };
    },
    code: () => String(laid), // follows the board: the code box shows the eggs that lie in the tray, not the clicks still rolling
    busy: () => !ready || flying > 0,
    dispose() {
      bossy.idle();
    },
  };
}
