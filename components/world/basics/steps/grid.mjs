// Step 11 "Rows and columns" (id: grid). A small field of 4 by 3 tiles with a number post along the top (0 to 3) and down the left side
// (0 to 2), crops on some tiles. The field unrolls row by row; a lit line runs right along the top posts, then down the left ones, and
// lights 1 example tile: (0, 1). Tile step: the player clicks a tile (a spot's id is "x,y": x to the right, y down, both from 0);
// a wrong one answers say.x and say.y with the tile it was.
const COLS = 4;
const ROWS = 3;
const TILE = 1.4;
const FX = 0.0;
const FZ = 0.8;
const HOT = '#FFB43A';
const CROPS = [[1, 1, 'wheat'], [3, 1, 'carrot'], [0, 2, 'cabbage'], [2, 2, 'wheat']];

export function createStep(ctx) {
  const { kit: k, bossy, step } = ctx;
  const { EASE } = k;
  const [ax, ay] = step.try.answer; // [2, 1]
  let ready = false;
  let solved = false;
  let flying = 0;

  const field = k.field(COLS, ROWS, { x: FX, z: FZ, tile: TILE });
  const back = FZ - (ROWS * TILE) / 2 - 0.3; // the back edge: the field unrolls away from it
  const half = (ROWS * TILE) / 2 + 0.3;
  const setUnroll = (s) => {
    field.root.scale.z = Math.max(0.001, s);
    field.root.position.z = back + half * Math.max(0.001, s);
  };
  setUnroll(0.001);
  field.root.visible = false;

  // numberPost plates do not store their text: keep it here
  const posts = {
    cols: field.posts.cols.map((p, i) => ({ p, text: String(i) })),
    rows: field.posts.rows.map((p, i) => ({ p, text: String(i) })),
  };
  const lightPost = (e, on) => e.p.plate.set(e.text, { ring: on ? HOT : null });

  async function intro() {
    flying++;
    bossy.look({ x: FX, y: 0.6, z: FZ });
    field.root.visible = true;
    for (let r = 1; r <= ROWS; r++) {
      await k.run(0.4, (e) => setUnroll((r - 1 + e) / ROWS), { ease: EASE.outCubic });
      k.puff(FX, 0.3, back + ((r - 0.5) * TILE) / 1 + 0.3, 3);
    }
    setUnroll(1);
    for (const [c, r, kind] of CROPS) {
      field.setCrop(c, r, kind, 0.75).grow(0.4);
      await k.wait(0.08);
    }
    await k.wait(0.3);
    // the lit line: along the top posts, then down the left ones
    for (let c = 0; c < COLS; c++) {
      lightPost(posts.cols[c], true);
      await k.wait(0.18);
    }
    for (let r = 0; r <= 1; r++) {
      lightPost(posts.rows[r], true);
      await k.wait(0.18);
    }
    field.light(0, 1, true);
    await k.wait(0.9);
    field.light(0, 1, false);
    posts.cols.forEach((e) => lightPost(e, false));
    posts.rows.forEach((e) => lightPost(e, false));
    await k.wait(0.2);
    flying--;
    ready = true;
    bossy.idle();
  }

  // the clickable box is the flat tile (a tall box would overlap the tile behind it on the screen)
  const flat = (box) => {
    box.max.y = 0.32;
    return box;
  };
  const tileIds = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) tileIds.push([c, r]);

  return {
    enter: () => intro(),
    update() {},
    spots: () => (ready && !solved ? tileIds.map(([c, r]) => k.hit(`${c},${r}`, `(${c}, ${r})`, () => flat(field.box(c, r)), 0)) : []),
    act(id) {
      if (!ready) return { result: 'more' };
      const m = /^(\d+),(\d+)$/.exec(id);
      if (!m) throw new Error(`grid step: no spot "${id}"`);
      const c = Number(m[1]);
      const r = Number(m[2]);
      if (c >= COLS || r >= ROWS) throw new Error(`grid step: no spot "${id}"`);
      if (solved) return { result: 'more' };
      const p = field.at(c, r);
      bossy.look({ x: FX + p.x, y: 0.4, z: FZ + p.z });
      if (c !== ax || r !== ay) {
        flying++;
        field.light(c, r, true);
        k.wait(0.6).then(() => {
          field.light(c, r, false);
          flying--;
        });
        return { result: 'wrong', say: { x: c, y: r } };
      }
      solved = true;
      flying++;
      field.light(c, r, true);
      const crop = field.setCrop(c, r, 'pumpkin', 1.1);
      Promise.all([crop.grow(0.6), bossy.cheer(1.2)]).then(() => {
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
