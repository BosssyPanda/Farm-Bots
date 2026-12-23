// The harvest's show in a running world: it keeps the crops that are in the air, the cart that rolls after them, what lies in the
// cart and the number over Bossy, and asks harvestFx.mjs for the cubes of this moment. The host draws them (harvestPool.mjs), so
// this file knows no three.js and is tested without a picture. The own farm (farm.mjs) and Home Farm's lesson field (../world.mjs) use
// the same show. No lesson on the other islands harvests, so their rows (host/lessonStrip.ts) keep their small sparkle.
//
// In a row: harvests less than STREAK_GAP seconds apart. The number starts at 2 ("x2"), the tone goes up one step per harvest.
// The cart stands in front of the field, rolls to the column of the crop that lands next, and keeps its load until the next run.
import { cartBoxes, harvestFx, loadBoxes, streakBoxes } from './harvestFx.mjs';

/** How the harvest looks in the game (owner's pick, 23 Dec 2026, from 3 films: "Bouncy"). */
export const HARVEST_STYLE = 'bouncy';
/** The cubes a pool needs at most: a whole 12 x 8 field picked at 4 times the speed. */
export const HARVEST_BOXES = 900;
/** Seconds between 2 harvests that still count as in a row (a harvest, a plant and a move take about 0.6 s). */
export const STREAK_GAP = 1.1;
/** How fast the cart follows, per second. */
const FOLLOW = 7;
/** The number goes this long after the last harvest. */
const NUMBER_STAYS = 1.1;
/** The cart grows in when the first crop of a run is picked. */
const CART_IN = 0.25;
/** What the cart shows at most, 3 across and 5 high; a longer harvest changes the cubes that lie there, 1 at a time. */
const PILE = 15;

const outBack = (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;

export function createHarvestShow(options) {
  const { draw, style } = options;
  const onLand = options.onLand ?? (() => {});
  const onTone = options.onTone ?? (() => {});
  let cartZ = options.cartZ, reduced = options.reduced ?? false;
  let clock = 0, streak = 0, last = -Infinity, cartX = null, cartAge = 0, fresh = true;
  let air = [], pile = [], taken = 0, drawn = false;
  const intoCart = (h) => {
    const cube = { crop: h.crop, golden: h.golden };
    if (pile.length < PILE) pile.push(cube);
    else pile[taken % PILE] = cube;
    taken += 1;
  };
  const emptyCart = () => {
    pile = [];
    taken = 0;
  };

  const show = {
    /** A crop was picked on the tile whose centre is x, z. */
    harvest({ x, z, crop, golden = false }) {
      if (fresh) {
        fresh = false;
        emptyCart();
      }
      if (cartX === null) {
        cartX = x;
        cartAge = 0;
      }
      streak = clock - last <= STREAK_GAP ? streak + 1 : 1;
      last = clock;
      air.push({ at: clock, from: [x, z], crop, golden, streak, landed: null, over: false });
      onTone(streak, golden);
    },
    /** One picture: `head` is the middle of Bossy's head, `facing` the camera's quaternion. True while something still moves. */
    update(dt, head, facing) {
      clock += dt;
      cartAge += dt;
      if (cartX === null) return false;
      const next = air.find((h) => h.landed === null);
      if (next !== undefined) cartX = reduced ? next.from[0] : cartX + (next.from[0] - cartX) * (1 - Math.exp(-FOLLOW * dt));
      const boxes = [];
      let dy = 0, squash = 1, hop = 0;
      for (const h of air) {
        const t = clock - h.at;
        const opts = { style, t, from: h.from, cart: [cartX, cartZ], crop: h.crop, streak: h.streak, golden: h.golden, reduced };
        const fx = harvestFx(h.landed === null ? opts : { ...opts, landed: h.landed });
        if (h.landed === null && t >= fx.landAt) {
          h.landed = [cartX, cartZ];
          intoCart(h);
          onLand(h.golden);
        }
        for (const box of fx.boxes) boxes.push(box);
        dy += fx.cartDy;
        squash *= fx.cartSquash;
        hop = fx.hop;
        h.over = t > fx.duration;
      }
      air = air.filter((h) => !h.over);
      const inK = reduced ? 1 : Math.min(1, cartAge / CART_IN);
      const size = inK >= 1 ? 1 : outBack(inK);
      const cart = [...cartBoxes(cartX, cartZ, dy, squash), ...loadBoxes([cartX, cartZ], pile, dy)];
      for (const box of cart) boxes.push(size === 1 ? box : { ...box, x: cartX + (box.x - cartX) * size, y: box.y * size, z: cartZ + (box.z - cartZ) * size, sx: box.sx * size, sy: box.sy * size, sz: box.sz * size });
      const counting = streak >= 2 && clock - last < NUMBER_STAYS;
      if (counting) for (const box of streakBoxes(streak, head, reduced ? 0 : hop, style, [facing.x, facing.y, facing.z, facing.w])) boxes.push(box);
      draw(boxes);
      drawn = true;
      return air.length > 0 || counting || inK < 1;
    },
    /** The run is over or skipped: nothing is in the air any more; the cart keeps what it has until the next run's first harvest. */
    settle() {
      for (const h of air) if (h.landed === null) intoCart(h);
      air = [];
      streak = 0;
      last = -Infinity;
      fresh = true;
    },
    /** A new field: the cart is gone too. */
    clear() {
      air = [];
      emptyCart();
      streak = 0;
      last = -Infinity;
      fresh = true;
      cartX = null;
      if (drawn) draw([]);
      drawn = false;
    },
    /** The line in front of the field the cart rolls on. */
    setCartZ(z) {
      cartZ = z;
    },
    setReduced(value) {
      reduced = value;
    },
    /** For the farm's own Row Cart, and for tests. */
    get cartX() {
      return cartX;
    },
    /** Crops in the cart since the run began (the cubes that show it stop at PILE). */
    get load() {
      return taken;
    },
    get streak() {
      return streak;
    },
  };
  return show;
}
