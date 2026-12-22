// Step 13 "A stack" (id: stack). The approved pose "stack" of the workbench scene, brought over and alive: a pile of 4 blocks of hay
// numbered 1 to 4 (4 on top) on a pallet, a push sign and a pop sign, a hook on a chain above. The bales land one by one with the word
// push at each thud. Pick step: the player clicks a bale (a spot's id is its number); only the top one (4) comes off: the hook lowers,
// takes it and lifts it away with the word pop. Coordinates inside R are the ones of the approved scene (bench top y = 0).
const STX = 0.1;
const STZ = 0.55;
const PITCH = 0.93;
const BASE_Y = 0.32;
const DX = [-0.18, 0.2, -0.12, 0.16];
const BW = 2.5;
const BD = 1.7;
const BH = 0.88;
const HOOK_HOME = 5.55;

export function createStep(ctx) {
  const { kit: k, bossy, step } = ctx;
  const { THREE, EASE, INK } = k;
  const options = step.try.options; // ["1", "2", "3", "4"]
  const R = k.grp('stack');
  R.position.set(-0.2, 0, -0.65);
  let ready = false;
  let solved = false;
  let flying = 0;

  // pallet
  const pallet = k.mk((b) => {
    b.box(STX - 1.7, 0, STZ - 1.25, STX + 1.7, 0.22, STZ + 1.25, k.col(0x5e4129, 0.03));
    for (const dz of [-1.1, -0.2, 0.7]) b.box(STX - 1.7, 0.22, STZ + dz, STX + 1.7, 0.32, STZ + dz + 0.45, k.col(0x77542f, 0.04));
  });
  R.add(pallet);
  pallet.visible = false;
  R.add(k.blob(STX, STZ + 0.2, 5.3, 3.8, 0.9, { parent: null }));

  // the bales, 4 on top
  const bales = options.map((n, i) => {
    const b = k.bale(Number(n), { parent: R, x: STX + DX[i], y: BASE_Y + i * PITCH, z: STZ, hot: i === options.length - 1 });
    b.root.visible = false;
    b.n = n;
    b.gone = false;
    return b;
  });
  const halo = k.halo(STX + 0.16, STZ + 0.6, 4.4, 3.2, { parent: R, y: 0.4 });
  halo.visible = false;
  const arrow = k.arrow(STX - 2.3, BASE_Y + 3 * PITCH + 1.0, STZ + 0.9, Math.PI / 2, 0.4, { parent: R });
  arrow.visible = false;

  // the hook on its chain, hanging above the pile
  const hook = k.grp('hook', R);
  hook.position.set(STX + 0.1, HOOK_HOME, STZ - 0.1);
  hook.add(
    k.mk((b) => {
      for (let i = 0; i < 20; i++) b.box(-0.05, -0.3 + i * 0.28, -0.05, 0.05, -0.12 + i * 0.28, 0.05, 'iron');
      b.box(-0.09, -0.95, -0.09, 0.09, 0.0, 0.09, 'metal');
      b.box(-0.09, -1.12, -0.09, 0.62, -0.92, 0.09, 'metal');
      b.box(0.42, -1.12, -0.09, 0.62, -0.68, 0.09, 'metal');
      b.box(-0.22, -0.2, -0.12, 0.22, 0.04, 0.12, 'ink');
    }, k.M, false),
  );

  // the push sign (green, arrow down) and the pop sign (orange, arrow up)
  const signBoard = (txt, x, z, bg, up) => {
    const g = k.grp(`sign:${txt}`, R);
    g.position.set(x, 0, z);
    g.add(k.mk((b) => b.box(-0.1, 0, -0.08, 0.1, 1.5, 0.08, k.col(0x4a3323, 0.02))));
    const p = k.plate(txt, 1.9, 1.15, {
      bg,
      fg: INK,
      size: 0.46,
      parent: g,
      y: 1.0,
      z: 0.08,
      draw: (c, w, h) => {
        c.fillStyle = INK;
        const cx = w / 2;
        const top0 = h * 0.16;
        c.beginPath();
        if (up) {
          c.moveTo(cx, top0);
          c.lineTo(cx - 70, top0 + 70);
          c.lineTo(cx + 70, top0 + 70);
        } else {
          c.moveTo(cx, top0 + 70);
          c.lineTo(cx - 70, top0);
          c.lineTo(cx + 70, top0);
        }
        c.closePath();
        c.fill();
      },
    });
    g.add(k.blob(0, 0.2, 2.2, 1.1, 0.6, { parent: null }));
    g.visible = false;
    return { g, p };
  };
  const pushSign = signBoard('push', -4.3, 0.5, '#9bd072', false);
  const popSign = signBoard('pop', -3.2, 2.4, '#f1a35b', true);

  // the word that flashes where something happens: push at a thud, pop when the bale leaves
  const word = (text, bg, y) => {
    const p = k.plate(text, 1.7, 0.7, { bg, fg: INK, size: 0.42, parent: R, x: STX - 2.9, y, z: STZ + 0.9 });
    p.root.scale.setScalar(0.01);
    return p;
  };
  const flash = async (p) => {
    await k.scaleTo(p.root, 1, { duration: 0.22, ease: EASE.outBack });
    await k.wait(0.4);
    await k.scaleTo(p.root, 0.01, { duration: 0.2, ease: EASE.inQuad });
  };
  const pushWord = word('push', '#9bd072', 1.2);
  const popWord = word('pop', '#f1a35b', 4.3);

  async function intro() {
    flying++;
    for (const s of [pushSign, popSign]) {
      k.drop(s.g, { from: 3.0, duration: 0.45 });
      await k.wait(0.15);
    }
    pallet.visible = true;
    await k.drop(pallet, { from: 2.5, duration: 0.4 });
    bossy.look({ x: STX - 0.2, y: 1.2, z: STZ + 0.5 });
    for (let i = 0; i < bales.length; i++) {
      pushWord.root.position.y = BASE_Y + i * PITCH + 0.9;
      await k.drop(bales[i].root, { from: 3.6 + i * 0.4, duration: 0.5, squash: 0.08 });
      flash(pushWord);
      await k.wait(0.2);
    }
    halo.visible = true;
    arrow.visible = true;
    await k.wait(0.3);
    flying--;
    ready = true;
    bossy.idle();
  }

  async function popTop(b) {
    flying++;
    const hy = BASE_Y + (options.length - 1) * PITCH + BH + 1.2; // hook's y when its tip sits on the top bale
    await k.slide(hook, { x: b.root.position.x + 0.0 }, { duration: 0.3 });
    await k.slide(hook, { y: hy }, { duration: 0.7, ease: EASE.inOutCubic });
    await k.wait(0.15);
    const y0 = b.root.position.y;
    const h0 = hook.position.y;
    popWord.root.position.y = 4.2;
    const wp = flash(popWord);
    await k.run(0.9, (e) => {
      hook.position.y = h0 + (HOOK_HOME + 2 - h0) * e;
      b.root.position.y = y0 + (HOOK_HOME + 2 - h0) * e;
    }, { ease: EASE.inOutCubic });
    b.root.visible = false;
    b.gone = true;
    await k.slide(hook, { y: HOOK_HOME }, { duration: 0.7 });
    await wp;
    flying--;
  }

  const baleBox = (b) => () => {
    const p = b.root.position;
    // only the front face: the boxes of the 4 bales then never overlap on the screen
    return new THREE.Box3(new THREE.Vector3(p.x - BW / 2 + R.position.x, p.y, p.z + BD / 2 - 0.1 + R.position.z), new THREE.Vector3(p.x + BW / 2 + R.position.x, p.y + BH, p.z + BD / 2 + 0.2 + R.position.z));
  };

  const signBox = (sign) => () => {
    const p = sign.g.position;
    return new THREE.Box3(new THREE.Vector3(p.x - 0.95 + R.position.x, 0.4, p.z - 0.2 + R.position.z), new THREE.Vector3(p.x + 0.95 + R.position.x, 1.7, p.z + 0.4 + R.position.z));
  };

  return {
    enter: () => intro(),
    update() {},
    // the pop sign is a button too (it looks like one and matches stack.pop()): it takes the top bale off, like a click on that bale
    spots: () => (ready && !solved ? [...bales.filter((b) => !b.gone).map((b) => k.hit(b.n, b.n, baleBox(b), 0)), k.hit('pop', 'pop', signBox(popSign), 0.1)] : []),
    act(id) {
      if (!ready) return { result: 'more' };
      if (id === 'pop') id = bales.filter((x) => !x.gone).at(-1)?.n ?? id;
      const b = bales.find((x) => x.n === id);
      if (!b) throw new Error(`stack step: no spot "${id}"`);
      if (solved || b.gone) return { result: 'more' };
      bossy.look({ x: b.root.position.x - 0.2, y: b.root.position.y + 0.5, z: STZ + 1 });
      if (id !== step.try.answer) {
        flying++;
        k.shake(b.root, { amp: 0.04, axis: 'z' }).then(() => flying--);
        return { result: 'wrong' };
      }
      solved = true;
      halo.visible = false;
      arrow.visible = false;
      popTop(b).then(() => bossy.cheer(1.0)).then(() => bossy.idle());
      return { result: 'right' };
    },
    code: () => step.java ?? null,
    busy: () => !ready || flying > 0,
    dispose() {
      bossy.idle();
    },
  };
}
