// Step 6 "Text" (id: string). A text step: a long empty name board hangs on 2 chains. Each letter the player types drops onto
// it as its own plate; on Enter the board swings and 2 double quotes snap on at both ends of the text. The name goes on to
// step 8 as carry.farmName.
const BX = 0.1; // the board's middle
const BZ = 0.3;
const BW = 8.4;
const BH = 1.6;
const BY = 0.9; // the board's lower edge above the bench
const TOP = 7.4; // the chains end up here, out of the picture; the board swings about this height
const PITCH = 0.56;
const PW = 0.52;
const PH = 1.05;

export function createStep(ctx) {
  const { kit: k, bossy, step } = ctx;
  if (!step) throw new Error('string step: words.json entry missing');
  const max = step.try.max;
  let ready = false;
  let value = '';
  let entered = false;
  let flying = 0;

  // the swing group sits at the top of the chains; everything hangs from it
  const swing = k.grp('swing');
  swing.position.set(BX, TOP, BZ);
  const hang = k.grp('hang', swing);
  hang.position.set(0, -TOP, 0);
  hang.add(
    k.mk((b) => {
      b.box(-BW / 2, BY, -0.1, BW / 2, BY + BH, 0.1, k.col(0x8a5a3e, 0.02));
      b.box(-BW / 2 + 0.12, BY + 0.12, 0.1, BW / 2 - 0.12, BY + BH - 0.12, 0.14, k.col(0xfaf4e6, 0.01));
      for (const sx of [-1, 1]) {
        for (let y = BY + BH; y < TOP; y += 0.22) b.box(sx * (BW / 2 - 0.3) - 0.05, y, -0.05, sx * (BW / 2 - 0.3) + 0.05, y + 0.16, 0.05, k.col(Math.round((y - BY) / 0.22) % 2 ? 0x9fa8ad : 0xb9c0c4, 0.03));
      }
    }),
  );
  const x0 = -BW / 2 + 1.05;
  const px = (i) => x0 + i * PITCH;
  const plateAt = (ch, i, extra = {}) => {
    const p = k.plate(ch, PW, PH, { bg: '#FFD27A', mono: true, size: PH * 0.62, parent: hang, x: px(i), y: BY + 0.28, z: 0.2, ...extra });
    return p;
  };
  const letters = []; // { ch, plate }
  let quotes = null;
  swing.visible = false;

  async function intro() {
    bossy.look({ x: BX, y: 2, z: BZ });
    await k.drop(swing, { from: 4.5, duration: 0.7 });
    await k.wait(0.2);
    bossy.idle();
    ready = true;
  }

  const sync = () => {
    // plates follow the typed text: new ones drop on, changed ones repaint, extra ones go
    for (let i = 0; i < value.length; i++) {
      const ch = value[i];
      if (!letters[i]) {
        const plate = plateAt(ch, i);
        letters[i] = { ch, plate };
        k.drop(plate.root, { from: 2.4, duration: 0.45, puff: false });
      } else if (letters[i].ch !== ch) {
        letters[i].ch = ch;
        letters[i].plate.set(ch);
        k.squash(letters[i].plate.root, 0.2, 0.25);
      }
    }
    while (letters.length > value.length) letters.pop().plate.root.removeFromParent();
    if (quotes) {
      quotes[1].root.position.x = px(value.length);
    }
  };

  async function enter() {
    entered = true;
    flying++;
    try {
      const q = (i) => k.plate('"', PW, PH, { bg: '#C9503C', fg: '#FAF4E6', mono: true, size: PH * 0.9, parent: hang, x: px(i), y: BY + 0.28, z: 0.2 });
      const open = q(-1);
      const close = q(value.length);
      quotes = [open, close];
      for (const p of quotes) p.root.visible = false;
      // the board swings, then the quotes snap on at both ends
      const rock = k.run(1.3, (e) => (swing.rotation.z = 0.05 * Math.sin(e * Math.PI * 3) * (1 - e)));
      await k.wait(0.25);
      await Promise.all([k.drop(open.root, { from: 1.8, duration: 0.4, puff: false }), k.drop(close.root, { from: 1.8, duration: 0.4, delay: 0.1, puff: false })]);
      await rock;
      swing.rotation.z = 0;
      await bossy.cheer(1.0);
    } finally {
      flying--;
      bossy.idle();
    }
  }

  return {
    enter: () => intro(),
    update() {},
    spots: () => [],
    act(id, data) {
      if (!ready) return { result: 'more' };
      const text = data && typeof data === 'object' && typeof data.value === 'string' ? data.value : '';
      if (id === 'type') {
        value = text.slice(0, max);
        sync();
        return { result: 'more' };
      }
      if (id !== 'enter') throw new Error(`string step: no spot "${id}"`);
      value = text.slice(0, max);
      sync();
      if (value.trim() === '') return { result: 'wrong' };
      if (!entered) enter();
      return { result: 'right' };
    },
    code: () => (entered ? `"${value}"` : value === '' ? step.java : value),
    carry: () => (entered ? { farmName: value.trim() } : {}),
    busy: () => !ready || flying > 0,
    dispose() {
      bossy.idle();
    },
  };
}
