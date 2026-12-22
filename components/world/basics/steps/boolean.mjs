// Step 2 "Yes or no" (id: boolean). A tap step: a sheep waits behind a closed gate under a flip board that says false.
// The player taps the gate: it swings open, the board turns to true, the sheep hops through. The code line follows at once.
const GX = -0.7; // the gate's middle: left of Bossy's face, so the board never covers him
const GZ = 1.5; // the gate's plane
const GS = 1.2; // the gate is scaled up so it reads in 2 seconds
const GATE_W = 2.6;
const POST_X = (GATE_W / 2 + 0.2) * GS; // the gate's posts stand at GX +- POST_X
const SHEEP_Z = GZ - 3.1; // waiting far enough behind the gate to be seen above its leaf
const BOARD_Z = -0.6;
const FALSE_RED = '#C9503C';
const TRUE_GREEN = '#3F7A2E';

export function createStep(ctx) {
  const { kit: k, bossy, step } = ctx;
  if (!step) throw new Error('boolean step: words.json entry missing');
  const falseText = step.java; // "false"
  const trueText = step.javaAfter; // "true"
  let ready = false;
  let opened = false;
  let flying = 0;
  let line = falseText;

  const fence = k.fence(GX - 3.6, GX + 3.4, GZ, { gap: [GX - POST_X, GX + POST_X] });
  const gate = k.gate({ x: GX, z: GZ, w: GATE_W, h: 1.7, s: GS });
  gate.root.scale.y = GS * 0.72; // a low farm gate: the sheep behind it is seen over the top rail

  // the flip board hangs on 2 chains above the sheep (a beam on the gate posts would hide the sheep behind it)
  const top = k.grp('top');
  const board = k.flipBoard(falseText, { parent: top, x: GX, y: 3.3, z: BOARD_Z, w: 2.7, h: 1.1, size: 0.66 });
  top.add(
    k.mk((b) => {
      for (const sx of [-1, 1]) for (let y = 4.4; y < 7; y += 0.22) b.box(GX + sx * 1.1 - 0.05, y, BOARD_Z - 0.05, GX + sx * 1.1 + 0.05, y + 0.16, BOARD_Z + 0.05, k.col(y % 0.44 < 0.22 ? 0xb9c0c4 : 0x9fa8ad, 0.03));
    }, k.M, false),
  );
  const paint = (t) => {
    board.value = String(t);
    board.label.set(t, { fg: t === trueText ? TRUE_GREEN : FALSE_RED });
  };
  board.set = paint; // flip() calls part.set(text) halfway through the turn: the colour changes with the word
  paint(falseText);

  const sheep = k.sheep({ x: GX - 3.4, z: -0.6, s: 1.0 });
  const arrow = k.arrow(GX - POST_X - 1.0, 1.4, GZ + 0.6, Math.PI / 2, 0.55);
  for (const o of [fence.root, gate.root, top, sheep.root, arrow]) o.visible = false;

  async function intro() {
    bossy.look({ x: GX, y: 1.5, z: GZ });
    fence.root.visible = true;
    await k.drop(gate.root, { from: 4.5, duration: 0.6 });
    await k.drop(top, { from: 3.5, duration: 0.55 });
    bossy.look({ x: sheep.root.position.x, y: 0.9, z: sheep.root.position.z });
    await k.drop(sheep.root, { from: 3.5, duration: 0.6 });
    await k.wait(0.2);
    await sheep.walkTo({ x: GX + 1.2, z: SHEEP_Z }, { duration: 1.9 });
    if (k.dead) return;
    bossy.idle();
    arrow.visible = true;
    ready = true;
  }

  return {
    enter: () => intro(),
    update() {},
    spots: () => (ready ? [k.hit('gate', 'gate', new k.THREE.Box3(new k.THREE.Vector3(GX - POST_X, 0, GZ - 0.4), new k.THREE.Vector3(GX + POST_X, 3.0, GZ + 0.4)), 0.1)] : []),
    act(id) {
      if (!ready) return { result: 'more' };
      if (id !== 'gate') throw new Error(`boolean step: no spot "${id}"`);
      if (opened) return { result: 'right' };
      opened = true;
      line = trueText;
      k.hideArrows();
      arrow.visible = false;
      flying++;
      bossy.point({ x: GX, y: 1.2, z: GZ });
      (async () => {
        // away from the player, into the pen, so the bench front stays free for the sheep
        await k.swing(gate.leaf, { y: 0.9 }, { duration: 0.8 });
        bossy.point(null);
        board.flip(trueText);
        await k.wait(0.35);
        bossy.look({ x: GX + 1.2, y: 1.2, z: GZ + 1 });
        await sheep.hopTo({ z: GZ + 0.7 }, { h: 1.1, duration: 1.0 });
        if (k.dead) return;
        await Promise.all([k.glow(sheep.root, { w: 2.4, d: 2.4 }), bossy.cheer(1.2)]);
        flying--;
        bossy.idle();
      })();
      return { result: 'right' };
    },
    code: () => line,
    busy: () => !ready || flying > 0,
    dispose() {
      bossy.idle();
    },
  };
}
