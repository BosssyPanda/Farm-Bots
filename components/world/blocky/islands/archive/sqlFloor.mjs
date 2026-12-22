// The SQL floor (Archive Tower, AGENTS.md §5.7): while a database task is open, the tables of the task lie on the Ledger Floor as block trays, and
// after a run the rows the query used, added, changed or removed show on them. Not in the look sample: the look is the founder's pick "SQL query
// screen, way 2" (a tray with a blue head per table, one row of blocks per table row, a cell's colour and height show its value; used rows glow
// gold and stand up, the others fade). Everything drawn comes from the view the screen wrote (lib/stores/sqlStage.ts): these tables, these marks.
//
//   floor = createSqlFloor({ scene, materials, ledger, bossy, control, stand, pools, bus, timeline, region? })
//   floor.show(view, { reduced, onShown })   draws the view; marks animate for about 2 s, then onShown() and the win (view.win) follow. Reduced motion:
//                                            the end state at once. The baked file strips and table cells (`ledger`, plan.mjs D27) are hidden.
//   floor.rest()                             the floor as the island arrives (the baked ledger shows again)
//   floor.seek(seconds)                      pictures and tests: the marks' animation at that time, nothing else moves
//   floor.update(dt), floor.busy, floor.state(), floor.dispose()
//
// Metres, the scene origin is the island centre; the floor is x -6..6, z 1..9, its surface y 0, +z south (the camera's side).

import * as THREE from 'three';
import { GeoBuilder } from '../../voxels.mjs';
import { nameBoxes } from './stage.mjs';

/** Where the tables may lie: inside the floor and clear of the screen's paper sheet at the left (about 300 px at 1440: floor x up to about -2.2 m) and the clipboard at the right. */
export const FLOOR_REGION = { x0: -2.0, x1: 5.6, z0: 1.4, z1: 8.4 };

const CELL_W = 1.0;
const CELL_D = 0.8;
const PAD = 0.14;
const HEAD_D = 1.15;
const GAP = 0.4;
const TRAY_Y = 0.1;
/** The head stands taller than the highest lifted row (a used row rises LIFT_USED), so its name is never hidden by one. */
const HEAD_Y = 0.95;
/** Table scale steps, tried from the biggest: all tables whole inside the region at the first one that fits. */
const SCALES = [1.3, 1.15, 1, 0.88, 0.76, 0.66, 0.56, 0.48];

/** Where Bossy watches from: south of the floor, in the middle of the free part, clear of the tables, the papers, the Run plank and the hedge. */
export const SQL_STAND = [4, 11.6];

const T_MARKS = 0.25; // seconds after the picture appears: the marks start
const LIFT_USED = 0.4;
const LIFT_CHANGED = 0.2;
const DROP_HEIGHT = 3;
const HOP_SECONDS = 0.7;
const WIN_GAP = 0.25;

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeOutCubic = (k) => 1 - (1 - k) ** 3;
const easeInCubic = (k) => k * k * k;
const easeOutBack = (k) => {
  const c = 1.9;
  return 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2;
};
const bounceOut = (k) => {
  if (k < 1 / 2.75) return 7.5625 * k * k;
  if (k < 2 / 2.75) return 7.5625 * (k -= 1.5 / 2.75) * k + 0.75;
  if (k < 2.5 / 2.75) return 7.5625 * (k -= 2.25 / 2.75) * k + 0.9375;
  return 7.5625 * (k -= 2.625 / 2.75) * k + 0.984375;
};

// ------------------------------------------------------------------------------------------------------------------------------ colours
const lin = (c) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const hexLin = (hex) => [lin((hex >> 16) & 255), lin((hex >> 8) & 255), lin(hex & 255)];
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/** The keys' colours: the same value is the same colour in every table (patch_id 2 and patch 2 belong together). */
const KEY_COLOURS = [0x4f6fb8, 0x3f9d92, 0x8a4f9e, 0xf0c24a, 0xe58aa8, 0xe0703a, 0x7fbf5a, 0x5fa8d8].map(hexLin);
const RAMP_LOW = hexLin(0xf5e3a0);
const RAMP_HIGH = hexLin(0xe0803a);
const NULL_COLOUR = hexLin(0x8a8f99);
const TRAY_COLOUR = hexLin(0x46536b);
const HEAD_COLOUR = hexLin(0x2f5ea8);
const GOLD = hexLin(0xffcf4a);
const GREEN = hexLin(0x8fe0c8);
const RED = hexLin(0xd9573b);
const FADE_TO = hexLin(0x4a443c);
const LETTER = hexLin(0xf1e3c6);

function hashText(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
const keyColour = (value) => KEY_COLOURS[typeof value === 'number' && Number.isFinite(value) ? ((Math.trunc(value) % 8) + 8) % 8 : hashText(String(value)) % 8];

/** One cell: its colour and height from its value alone (a number's height relative to its column). */
function cellLook(value, column, span) {
  if (value === null) return { rgb: NULL_COLOUR, height: 0.1 };
  const keyed = column.key !== null;
  if (keyed || typeof value === 'string') return { rgb: keyColour(value), height: 0.3 };
  const t = clamp01(Math.log1p(Math.max(0, value)) / Math.log1p(100));
  const rel = span.max === span.min ? 0.5 : (value - span.min) / (span.max - span.min);
  return { rgb: mix(RAMP_LOW, RAMP_HIGH, t), height: 0.22 + 0.5 * clamp01(rel) };
}

/** The colour and glow a cell shows in a variant of its row. */
function variantLook(rgb, variant) {
  switch (variant) {
    case 'lit': return { rgb: mix(rgb, GOLD, 0.82), emissive: 1 };
    case 'added': return { rgb: mix(rgb, GREEN, 0.5), emissive: 0.7 };
    case 'removed': return { rgb: mix(rgb, RED, 0.6), emissive: 0.4 };
    case 'faded': return { rgb: mix(rgb, FADE_TO, 0.86), emissive: 0 };
    default: return { rgb, emissive: 0 };
  }
}

// ------------------------------------------------------------------------------------------------------------------------------- layout
const footprint = (table, scale) => ({
  w: Math.max(1, table.columns.length) * CELL_W * scale + 2 * PAD,
  d: HEAD_D + Math.max(1, table.rows.length) * CELL_D * scale + PAD,
});

/**
 * Where each table lies: tables left to right on shelves (rows of tables) from the north, centred in `region`, at the biggest scale where all of them
 * lie whole inside it. Returns { scale, places: [{ x0, z0, w, d }] } in the tables' own order.
 */
export function layoutTables(tables, region = FLOOR_REGION) {
  const width = region.x1 - region.x0;
  const depth = region.z1 - region.z0;
  let last = null;
  for (const scale of SCALES) {
    const shelves = [];
    let shelf = { items: [], w: 0, d: 0 };
    tables.forEach((table, index) => {
      const f = footprint(table, scale);
      if (shelf.items.length > 0 && shelf.w + GAP + f.w > width) {
        shelves.push(shelf);
        shelf = { items: [], w: 0, d: 0 };
      }
      shelf.w += shelf.items.length > 0 ? GAP + f.w : f.w;
      shelf.d = Math.max(shelf.d, f.d);
      shelf.items.push({ index, ...f });
    });
    shelves.push(shelf);
    const total = shelves.reduce((sum, s) => sum + s.d, 0) + GAP * (shelves.length - 1);
    const places = new Array(tables.length);
    let z = region.z0 + Math.max(0, (depth - total) / 2);
    for (const s of shelves) {
      let x = region.x0 + Math.max(0, (width - s.w) / 2);
      for (const item of s.items) {
        places[item.index] = { x0: x, z0: z, w: item.w, d: item.d };
        x += item.w + GAP;
      }
      z += s.d + GAP;
    }
    last = { scale, places, fits: total <= depth && shelves.every((s) => s.w <= width) };
    if (last.fits) return last;
  }
  return last;
}

// ---------------------------------------------------------------------------------------------------------------------------- geometry
function nameOf(name) {
  const clean = [...String(name).toUpperCase()].filter((ch) => /[A-Z0-9_.-]/.test(ch)).slice(0, 14).join('');
  return clean === '' ? '_' : clean;
}

/** A table's tray and head with its name flat on the head (readable from the south). Local origin: the table's north-west corner. */
function trayGeometry(table, place) {
  const b = new GeoBuilder();
  b.box(0, 0, 0, place.w, TRAY_Y, place.d, TRAY_COLOUR);
  b.box(0, TRAY_Y, 0, place.w, HEAD_Y, HEAD_D, HEAD_COLOUR);
  const glyphs = nameBoxes(nameOf(table.name)).filter((box) => box[7] === true);
  let x0 = Infinity;
  let x1 = -Infinity;
  for (const g of glyphs) {
    x0 = Math.min(x0, g[0]);
    x1 = Math.max(x1, g[3]);
  }
  const k = Math.min(1.25, (place.w - 0.4) / Math.max(0.01, x1 - x0));
  const cx = place.w / 2 - ((x0 + x1) / 2) * k;
  const cz = 0.45;
  for (const [gx0, gy0, , gx1, gy1] of glyphs) {
    b.box(cx + gx0 * k, HEAD_Y, cz - gy1 * k, cx + gx1 * k, HEAD_Y + 0.07, cz - gy0 * k, LETTER, { emissive: 0.25, warm: 1 });
  }
  return b.build();
}

/** One row's blocks in a variant, local origin at the row's north-west corner and the tray's top. `skip` lists the columns drawn apart (the flipping cells). */
function rowGeometry(cells, variant, scale, skip) {
  const b = new GeoBuilder();
  const cw = CELL_W * scale;
  const cd = CELL_D * scale;
  cells.forEach((cell, c) => {
    if (skip.has(c)) return;
    const { rgb, emissive } = variantLook(cell.rgb, variant);
    const opts = emissive > 0 ? { emissive, warm: 1 } : {};
    b.box(c * cw + 0.04, 0, 0.04, (c + 1) * cw - 0.04, cell.height, cd - 0.04, rgb, opts);
  });
  return b.build();
}

/** One cell as its own block, centred on its own middle so it can flip. */
function cellGeometry(cell, variant, scale) {
  const { rgb, emissive } = variantLook(cell.rgb, variant);
  const w = CELL_W * scale - 0.08;
  const d = CELL_D * scale - 0.08;
  const b = new GeoBuilder();
  b.box(-w / 2, -cell.height / 2, -d / 2, w / 2, cell.height / 2, d / 2, rgb, emissive > 0 ? { emissive, warm: 1 } : {});
  return b.build();
}

// ---------------------------------------------------------------------------------------------------------------------------------- floor
export function createSqlFloor({ scene, materials, ledger = null, bossy = null, control = null, stand = SQL_STAND, pools = null, bus = null, timeline = null, region = FLOOR_REGION }) {
  const group = new THREE.Group();
  group.name = 'sql-floor';
  group.visible = false;
  scene.add(group);

  let content = null; // { run, win, tables, duration, t, ... }
  let previous = new Map(); // table name -> the rows (as strings) the last picture showed, to see which cell changed
  let onShown = null;
  let reducedNow = false;
  let doneAt = Infinity; // content time when the picture counts as shown
  let announced = true;
  let winAt = null; // content time when the win starts
  let hop = null; // { t0 }
  const sparkTint = new THREE.Color(0xffd27a);
  const lookTarget = new THREE.Vector3();

  const geometries = new Set();
  const keep = (geometry) => {
    geometries.add(geometry);
    return geometry;
  };

  function meshOf(geometry) {
    const mesh = new THREE.Mesh(geometry ?? new THREE.BufferGeometry(), materials.block);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.userData.noPick = true;
    return mesh;
  }

  function clearContent() {
    if (content === null) return;
    for (const table of content.tables) group.remove(table.group);
    for (const g of geometries) g.dispose();
    geometries.clear();
    content = null;
  }

  function build(view) {
    const tables = view.tables;
    const { scale, places } = layoutTables(tables, region);
    const hasMarks = view.usedNone === true || tables.some((t) => t.marks.some((m) => m !== null));
    const first = previous.size === 0;
    const out = [];
    let addedCount = 0;
    let removedCount = 0;
    let flipCount = 0;
    let latest = 0;
    tables.forEach((table, ti) => {
      const place = places[ti];
      const g = new THREE.Group();
      g.name = `sql-table-${table.name}`;
      g.position.set(place.x0, 0, place.z0);
      const tray = meshOf(keep(trayGeometry(table, place)));
      const unroll = !first && !previous.has(table.name);
      const trayGroup = new THREE.Group();
      trayGroup.add(tray);
      g.add(trayGroup);
      const spans = table.columns.map((_, c) => {
        const nums = table.rows.map((r) => r[c]).filter((v) => typeof v === 'number');
        return { min: nums.length ? Math.min(...nums) : 0, max: nums.length ? Math.max(...nums) : 0 };
      });
      const before = previous.get(table.name) ?? null;
      const rows = table.rows.map((values, ri) => {
        const mark = table.marks[ri] ?? null;
        const cells = values.map((v, c) => cellLook(v, table.columns[c], spans[c]));
        // The cells that differ from the picture before (same table, same row place): they flip, the rest stays.
        const flips = [];
        if (mark === 'changed' && before !== null && before[ri] !== undefined && before[ri].length === values.length) {
          values.forEach((v, c) => {
            if (before[ri][c] !== String(v)) flips.push(c);
          });
        }
        const row = {
          ti,
          ri,
          mark,
          cells,
          flips: flips.map((c) => ({ col: c, mesh: null, old: null, k: 0 })),
          variant: 'none',
          x: PAD,
          z: HEAD_D + ri * CELL_D * scale,
          mesh: null,
          geoms: new Map(),
          spawnAt: first ? 0.05 * ri + 0.1 : unroll ? 0.45 + 0.05 * ri : -Infinity,
          appearAt: 0,
          leaveAt: 0,
          flipAt: 0,
        };
        row.mesh = meshOf(null);
        row.group = new THREE.Group();
        row.group.position.set(row.x, TRAY_Y, row.z);
        row.group.add(row.mesh);
        g.add(row.group);
        row.skip = new Set(flips);
        if (mark === 'added') {
          row.appearAt = T_MARKS + 0.35 + 0.08 * addedCount;
          addedCount += 1;
          latest = Math.max(latest, row.appearAt + 0.65);
        } else if (mark === 'removed') {
          row.leaveAt = T_MARKS + 0.5 + 0.1 * removedCount;
          removedCount += 1;
          latest = Math.max(latest, row.leaveAt + 0.7);
        } else if (mark === 'used') latest = Math.max(latest, T_MARKS + 0.45);
        else if (mark === 'changed') {
          if (flips.length > 0) {
            row.flipAt = T_MARKS + 0.3 + 0.12 * flipCount;
            flipCount += 1;
            latest = Math.max(latest, row.flipAt + 0.6);
          } else latest = Math.max(latest, T_MARKS + 0.45);
        } else if (hasMarks) latest = Math.max(latest, T_MARKS + 0.45);
        if (row.spawnAt > -Infinity) latest = Math.max(latest, row.spawnAt + 0.4);
        return row;
      });
        if (unroll) latest = Math.max(latest, 0.6);
      group.add(g);
      out.push({ name: table.name, group: g, trayGroup, unroll, place, rows, scale, table });
    });
    return { run: view.run, win: view.win, tables: out, hasMarks, duration: latest, t: 0, scale };
  }

  function geometryOf(row, variant, scale) {
    let g = row.geoms.get(variant);
    if (!g) {
      g = keep(rowGeometry(row.cells, variant, scale, row.skip));
      row.geoms.set(variant, g);
    }
    return g;
  }

  function applyRow(content, row, t, scale) {
    const hasMarks = content.hasMarks;
    let visible = t >= row.spawnAt;
    let y = 0;
    let sx = 1;
    let sy = 1;
    let variant = 'base';
    if (visible && row.spawnAt > -Infinity) sy = easeOutBack(clamp01((t - row.spawnAt) / 0.35));
    if (row.mark === 'used' || row.mark === 'changed') {
      const k = clamp01((t - T_MARKS) / 0.4);
      y = (row.mark === 'used' ? LIFT_USED : LIFT_CHANGED) * easeOutBack(k);
      if (row.mark === 'used' || row.flips.length === 0) variant = k > 0 ? 'lit' : 'base';
    } else if (row.mark === 'added') {
      visible = visible && t >= row.appearAt;
      const k = clamp01((t - row.appearAt) / 0.6);
      y = (1 - bounceOut(k)) * DROP_HEIGHT;
      variant = 'added';
    } else if (row.mark === 'removed') {
      const k = clamp01((t - row.leaveAt) / 0.7);
      y = DROP_HEIGHT * easeInCubic(k);
      sx = sy = Math.max(0.0001, 1 - k) * sy;
      visible = visible && k < 1;
      variant = 'removed';
    } else if (hasMarks) {
      const k = clamp01((t - T_MARKS) / 0.4);
      if (k > 0) variant = 'faded';
      sy *= 1 - 0.5 * easeOutCubic(k);
    }
    // the table's unroll: its tray scales in along z first
    row.group.visible = visible;
    row.group.position.y = TRAY_Y + y;
    row.group.scale.set(sx, Math.max(0.0001, sy), sx);
    if (variant !== row.variant) {
      row.variant = variant;
      row.mesh.geometry = geometryOf(row, variant, scale);
    }
    if (row.flips.length > 0) applyFlips(row, t, scale);
  }

  function applyFlips(row, t, scale) {
    const cw = CELL_W * scale;
    const cd = CELL_D * scale;
    for (const flip of row.flips) {
      if (flip.mesh === null) {
        flip.mesh = meshOf(null);
        flip.old = keep(cellGeometry(row.oldCells?.[flip.col] ?? row.cells[flip.col], 'lit', scale));
        flip.now = keep(cellGeometry(row.cells[flip.col], 'lit', scale));
        flip.mesh.geometry = flip.old;
        row.group.add(flip.mesh);
      }
      const k = clamp01((t - row.flipAt) / 0.5);
      const cell = k < 0.5 ? row.oldCells?.[flip.col] ?? row.cells[flip.col] : row.cells[flip.col];
      flip.mesh.geometry = k < 0.5 ? flip.old : flip.now;
      flip.mesh.rotation.x = k < 0.5 ? k * Math.PI : (k - 1) * Math.PI;
      flip.mesh.position.set(flip.col * cw + cw / 2, cell.height / 2 + Math.sin(Math.PI * k) * 0.6, cd / 2);
    }
  }

  function applyAll(t) {
    if (content === null) return;
    content.t = t;
    for (const table of content.tables) {
      if (table.unroll) {
        const k = easeOutCubic(clamp01(t / 0.5));
        table.trayGroup.scale.set(1, 1, Math.max(0.0001, k));
        table.trayGroup.visible = k > 0;
      }
      for (const row of table.rows) applyRow(content, row, t, table.scale);
    }
  }

  // ------------------------------------------------------------------------------------------------------------------------- Bossy
  function bossyWatches() {
    if (bossy === null || control === null) return;
    control.bossyBusy = true;
    bossy.state.lift = 0.5;
    if (reducedNow) bossy.place(stand[0], stand[1]);
    else bossy.moveTo(stand[0], stand[1], 0.5);
    const lit = content.tables.flatMap((t) => t.rows.filter((r) => r.mark !== null).map((r) => ({ t, r })));
    const at = lit.length > 0 ? lit[0] : null;
    if (at !== null) {
      lookTarget.set(at.t.place.x0 + at.r.x + 0.5, 0.3, at.t.place.z0 + at.r.z + 0.4);
      bossy.lookAt(lookTarget);
    }
  }

  function sparkle() {
    if (pools === null || bossy === null) return;
    const p = bossy.position;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      pools.glow.spawn({ x: p.x, y: p.y + 0.3, z: p.z, vx: Math.cos(a) * 1.3, vy: 1.6 + (i % 3) * 0.4, vz: Math.sin(a) * 1.3, life: 1.1, size: 0.4, endSize: 0, color: sparkTint, gravity: 2.4 });
    }
  }

  function afterShown() {
    if (announced) return;
    announced = true;
    const cb = onShown;
    onShown = null;
    cb?.();
    if (content === null) return;
    if (content.win === 'step') winAt = content.duration + WIN_GAP;
    else if (content.win === 'challenge') winAt = content.duration + WIN_GAP;
    else if (bossy !== null && control !== null) {
      bossy.lookAt(null);
      control.bossyBusy = false;
    }
    if (winAt !== null && reducedNow) startWin();
  }

  function startWin() {
    const kind = content.win;
    winAt = null;
    if (bossy !== null) bossy.lookAt(null);
    if (kind === 'step') {
      if (reducedNow) {
        if (control !== null) control.bossyBusy = false;
        return;
      }
      hop = { t0: content.t };
      sparkle();
      return;
    }
    // the island's own win scene (world.mjs run:win: the golden wave, the drawers, the seal), then Bossy's loop where he stands
    bus?.emit('run:win', {});
    if (bossy === null) return;
    const cheer = () => {
      bossy.cheer(true);
      if (control !== null) control.bossyBusy = false;
    };
    if (reducedNow || timeline === null) cheer();
    else timeline.at(0.6, () => bossy.victoryLoop(1.6, 2.6, cheer));
  }

  // -------------------------------------------------------------------------------------------------------------------------- api
  function snapshotOf(view) {
    const map = new Map();
    for (const table of view.tables) {
      const rows = [];
      table.rows.forEach((values, ri) => {
        if (table.marks[ri] === 'removed') return;
        rows.push(values.map((v) => String(v)));
      });
      map.set(table.name, rows);
    }
    return map;
  }

  return {
    group,
    show(view, { reduced = false, onShown: done = null } = {}) {
      reducedNow = reduced;
      // the cells as the last picture showed them, for the flip: the previous view's rows by place
      const before = previous;
      const oldCells = new Map();
      if (content !== null) {
        for (const table of content.tables) oldCells.set(table.name, table.rows.map((r) => r.cells));
      }
      clearContent();
      previous = before;
      content = build(view);
      for (const table of content.tables) {
        const old = oldCells.get(table.name);
        if (old === undefined) continue;
        table.rows.forEach((row, ri) => {
          if (row.flips.length > 0) row.oldCells = old[ri] ?? null;
        });
      }
      previous = snapshotOf(view);
      if (ledger !== null) ledger.visible = false;
      group.visible = true;
      onShown = done;
      announced = false;
      winAt = null;
      hop = null;
      bossyWatches();
      if (reduced) {
        applyAll(content.duration + 0.01);
        content.t = content.duration + 0.01;
        afterShown();
        if (winAt !== null) startWin();
      } else {
        applyAll(0);
        doneAt = content.duration;
      }
    },
    rest() {
      clearContent();
      previous = new Map();
      onShown = null;
      announced = true;
      winAt = null;
      hop = null;
      group.visible = false;
      if (ledger !== null) ledger.visible = true;
      if (control !== null && bossy !== null && control.bossyBusy) {
        bossy.lookAt(null);
        control.bossyBusy = false;
      }
    },
    seek(seconds) {
      applyAll(seconds);
    },
    update(dt) {
      if (content === null) return;
      if (content.t < content.duration + 0.01 || !announced || winAt !== null || hop !== null) {
        const t = content.t + dt;
        applyAll(t);
        if (!announced && t >= doneAt) afterShown();
        if (winAt !== null && t >= winAt) startWin();
        if (hop !== null) {
          const k = (t - hop.t0) / HOP_SECONDS;
          if (k >= 1) {
            bossy.state.lift = 0.5;
            hop = null;
            if (control !== null) control.bossyBusy = false;
          } else bossy.state.lift = 0.5 + 0.8 * Math.sin(Math.PI * k);
        }
      }
    },
    get busy() {
      return content !== null && (!announced || winAt !== null || hop !== null || content.t < content.duration);
    },
    state() {
      return {
        visible: group.visible,
        ledgerVisible: ledger === null ? null : ledger.visible,
        run: content?.run ?? null,
        t: content?.t ?? 0,
        duration: content?.duration ?? 0,
        scale: content?.scale ?? 1,
        tables:
          content?.tables.map((table) => ({
            name: table.name,
            x0: table.place.x0,
            z0: table.place.z0,
            w: table.place.w,
            d: table.place.d,
            rows: table.rows.map((row) => ({ mark: row.mark, variant: row.variant, visible: row.group.visible, y: row.group.position.y - TRAY_Y, flips: row.flips.length })),
          })) ?? [],
      };
    },
    dispose() {
      clearContent();
      scene.remove(group);
    },
  };
}
