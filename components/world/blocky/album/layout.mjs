// Where everything stands on the album's rack, as pure maths (metres): the 5 pages from the floor up, each with 1 or 2 rows on its own
// boards, the items along a row, the gift's glass box at the right end, and where the camera stands to show 1 page close.
// Item order is the album's own: crops, machines, skins, decorations, badges.
import { RACK } from './room.mjs';

export const PAGES = ['crops', 'machines', 'skins', 'decorations', 'badges'];
/** Free width of a row (the rest of the board is the gift's). Rows start at x = ROW_X0. */
export const ROW_W = 4.2;
export const ROW_X0 = -2.7;
export const GIFT_X = 2.2;
const FLOOR_BOARD = 0.62;
const GAP_BETWEEN_PAGES = 0.35;
export const FOV = 30;

/** How many slots wide a machine stands (the long ones take more room). */
export const SPAN = { 'row-cart': 1.6, 'price-board': 1.6, 'sorting-shelf': 1.6, 'tractor-bench': 1.6, 'packing-press': 1.3, 'bin-silo': 1.3, 'crate-stacker': 1.3 };

const rowsOf = (n, count) => {
  const out = [];
  let left = n;
  for (let i = 0; i < count; i++) {
    const take = Math.ceil(left / (count - i));
    out.push(take);
    left -= take;
  }
  return out;
};
const CONFIG = {
  crops: { split: (n) => rowsOf(n, 3), clear: 1.0 },
  machines: { split: (n) => rowsOf(n, 3), clear: 1.0 },
  skins: { split: (n) => rowsOf(n, 3), clear: 0.95 },
  decorations: { split: (n) => rowsOf(n, 3), clear: 0.85 },
  badges: { split: (n) => rowsOf(n, 3), clear: 0.7, extra: 0.3 },
};

/** `pages`: [{ page, ids: [...] }] in album order. Returns the page layouts. */
export function albumLayout(pages) {
  let base = FLOOR_BOARD;
  return pages.map(({ page, ids }) => {
    const cfg = CONFIG[page];
    const sizes = cfg.split(ids.length).filter((n) => n > 0);
    const rowH = cfg.clear + 0.58 + (cfg.extra ?? 0);
    const spans = ids.map((id) => (page === 'machines' ? (SPAN[id] ?? 1) : 1));
    let cursor = 0;
    const rows = sizes.map((count) => {
      const take = ids.slice(cursor, cursor + count);
      const takeSpans = spans.slice(cursor, cursor + count);
      cursor += count;
      return { ids: take, spans: takeSpans, slots: takeSpans.reduce((sum, s) => sum + s, 0) };
    });
    const widest = Math.max(...rows.map((row) => row.slots));
    const slot = Math.min(0.95, ROW_W / widest);
    const out = rows.map((row, k) => {
      // the first row is the upper one: reading goes top to bottom
      const level = rows.length - 1 - k;
      const y = base + level * rowH;
      let x = ROW_X0 + (ROW_W - row.slots * slot) / 2;
      const items = row.ids.map((id, i) => {
        const w = row.spans[i] * slot;
        const at = { id, x: x + w / 2, y, width: w, clear: cfg.clear };
        x += w;
        return at;
      });
      return { y, items };
    });
    const top = base + rows.length * rowH;
    const layout = { page, rows: out, slot, base, top, gift: { x: GIFT_X, y: out[0].y }, centreY: (base + top) / 2 - 0.15 };
    base = top + GAP_BETWEEN_PAGES;
    return layout;
  });
}

/** Every board's top face (y), lowest first. */
export function boardYs(layouts) {
  return layouts.flatMap((layout) => layout.rows.map((row) => row.y)).sort((a, b) => a - b);
}

/**
 * The camera for one page: position and target (metres), looking toward -z. The rack's left edge stands at 25% of the window's width
 * (the tabs and a piece of the barn door are to its left) and Bossy has 1.6 m to the right of the rack.
 */
export const LEFT = 0.25;
export function pageView(layout, aspect) {
  const tanV = Math.tan((FOV * Math.PI) / 360);
  const width = (RACK.half * 2 + 1.6) / (1 - LEFT - 0.03);
  const halfH = (layout.top - layout.base) / 2 + 0.9;
  const dist = Math.max(width / (2 * tanV * aspect), halfH / tanV);
  const visible = 2 * tanV * aspect * dist;
  const target = [-RACK.half - 0.1 + (0.5 - LEFT) * visible, layout.centreY, RACK.z];
  return { position: [target[0], target[1] + 0.12, target[2] + dist], target, dist, fov: FOV };
}

/** Screen position (0..1, y down) of a point seen from `view` (looking down -z). */
export function screenOf(view, aspect, p) {
  const depth = view.position[2] - p[2];
  const tanV = Math.tan((view.fov * Math.PI) / 360);
  return { x: 0.5 + (p[0] - view.target[0]) / (2 * tanV * aspect * depth), y: 0.5 - (p[1] - view.target[1] - 0.12) / (2 * tanV * depth), depth };
}
