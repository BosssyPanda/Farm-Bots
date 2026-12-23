// Map changes (22 Dec 2026): setInput(false) leaves the canvas's pointer and wheel to the world map's own camera; heroPoseOf reads an island's hero pose.
// Ported as written from the founder-approved look sample (look-samples commit 6362a5d, shared/camera.js). Changes: D0, D10, D1 (holdStill: no idle drift while a lesson step or challenge is open), and D4 (the field view frames the tiles the open step really uses, plus Bossy, inside the area no paper covers: setReserve for the sign, the clipboard and the plank). To re-sync: copy the file again and re-apply the named changes.
// Orbit camera rig: owns ctx.camera and all pointer / wheel input on ctx.canvas.
import * as THREE from 'three';
import { Tweens, clamp, ease } from './util.mjs';

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;

const MIN_DIST = 18;
const MAX_DIST = 140;
const MIN_EL = -20 * DEG;
const MAX_EL = 80 * DEG;
const PAN_RADIUS = 30;
const ORBIT_AZ_PER_PX = 0.28 * DEG;
const ORBIT_EL_PER_PX = 0.22 * DEG;
const WHEEL_RATE = 0.0012;
const DAMP_RATE = 9;
const IDLE_AFTER = 8;
const DRIFT_RATE = 1.2 * DEG;
const DRAG_THRESHOLD_PX = 3;

const TRAUMA_DECAY = 1.4;
const SHAKE_POS = 0.35;
const SHAKE_ROLL = 0.6 * DEG;

const NEAR = 0.5;
const FAR = 2000;

// Width kept clear on the right until the page reports the code card's real size (its folded tab + gap).
const CARD_RESERVE_PX = 44 + 16;
// D4: the field view fits the tiles in use plus a 1 m border and Bossy's head, at the same 50 degrees. The whole 12 x 8
// field (a 14 m wide box) keeps today's fill; a small field (7 m wide or less) fills more of the free area and so comes closer.
const HOME_FIELD = { cy: 0.5, border: 1, bossyHeight: 3.4, elevation: 50 * DEG, small: { box: 7, fillW: 0.9, fillH: 0.86 }, big: { box: 14, fillW: 0.78, fillH: 0.7 } };
// The field the world has when it writes none (the island's whole fenced field, in metres).
const WHOLE_FIELD = Object.freeze({ x0: -6, z0: 1, cols: 12, rows: 8 });
// The closest a field view may stand (a 4 x 1 field), below the player's own MIN_DIST zoom limit.
const FIELD_MIN_DIST = 6;
// Half the width of Bossy with his rotors (hub 1.45 m + blade 0.42 m), and the air kept between him and the edge of the free area.
const BOSSY_HALF_SPAN = 1.87;
const FIELD_AIR_PX = 24;
// An island that writes no ctx.field of its own (every island but Home Farm) keeps its fixed box for a challenge: { cx, cy, cz, halfW, halfD, fillW, fillH }.
const LEGACY_FILL_H = 0.7;

const HOME_POSES = {
  hero: { tx: 0.15, ty: 4, tz: 0.35, distance: 104, azimuth: 25 * DEG, elevation: 9 * DEG, span: 48 },
  windmill: { tx: -11, ty: 7.5, tz: -8, distance: 34, azimuth: 28 * DEG, elevation: 13 * DEG },
  under: { tx: 0, ty: -8, tz: 0, distance: 70, azimuth: 40 * DEG, elevation: -14 * DEG },
  waterfall: { tx: 18, ty: -5, tz: 10, distance: 38, azimuth: 62 * DEG, elevation: 9 * DEG },
  // The shop's placing view: nearer, looking down, the island about 85% of the window's width (the free width, so no paper beside it).
  place: { tx: 0.15, ty: 2, tz: 0.6, distance: 30, azimuth: 14 * DEG, elevation: 42 * DEG, span: 56 },
  wide: { tx: 0, ty: 0, tz: 0, distance: 120, azimuth: 15 * DEG, elevation: 22 * DEG, span: 48 },
  // the whole island close, as the map's view (picture tool for the fly-in moment)
  flyin: { tx: 0.8, ty: 0.6, tz: 2.2, distance: 60, azimuth: 22 * DEG, elevation: 26 * DEG, span: 31 },
  // the player's own farm (picture tool poses): the lesson view pulled back, steep, and one close pose per machine
  farm1: { tx: 0, ty: 0.2, tz: 4.7, distance: 20, azimuth: 5 * DEG, elevation: 55 * DEG, span: 15.6 },
  farm3: { tx: 0, ty: 0, tz: 5, distance: 20, azimuth: 0, elevation: 68 * DEG, span: 16 },
  m_hopper: { tx: -5.3, ty: 0.9, tz: 0.35, distance: 8, azimuth: 0, elevation: 34 * DEG },
  m_sprinkler: { tx: -3.5, ty: 0.9, tz: 0.4, distance: 8, azimuth: 0, elevation: 34 * DEG },
  m_press: { tx: -1.0, ty: 0.9, tz: 0.4, distance: 8, azimuth: 0, elevation: 34 * DEG },
  m_board: { tx: 2.2, ty: 0.9, tz: 0.2, distance: 8.5, azimuth: 0, elevation: 30 * DEG },
  m_silo: { tx: 5.1, ty: 0.6, tz: 0.4, distance: 7, azimuth: 0, elevation: 34 * DEG },
  m_stacker: { tx: 6.8, ty: 0.6, tz: 2.6, distance: 9, azimuth: -55 * DEG, elevation: 30 * DEG },
  m_shelf: { tx: 6.8, ty: 0.6, tz: 6.0, distance: 9, azimuth: -55 * DEG, elevation: 30 * DEG },
  m_tractors: { tx: -6.0, ty: 0.4, tz: 5, distance: 13, azimuth: -70 * DEG, elevation: 32 * DEG },
  m_cart: { tx: 0, ty: 0.3, tz: 9.7, distance: 11, azimuth: 0, elevation: 30 * DEG },
  farmM: { tx: 0, ty: 0.6, tz: 12.2, distance: 12, azimuth: 0, elevation: 24 * DEG, span: 18 },
  farmW: { tx: -8.4, ty: 0.6, tz: 3.2, distance: 12, azimuth: -40 * DEG, elevation: 26 * DEG, span: 10 },
};
const GLIDE_START = { tx: 0, ty: -6, tz: 0, distance: 100, azimuth: -55 * DEG, elevation: -10 * DEG };
const HOME_WIN_POSE = { tx: 0, ty: 0, tz: 0, distance: 96, azimuth: 5 * DEG, elevation: 16 * DEG, span: 48 };
// Share of the free width (the window minus the code card) a whole-island view may fill.
const SPAN_FILL = 0.86;
const HOME_TOUR = ['hero', 'windmill', 'field', 'waterfall', 'under', 'wide', 'hero'];
const TOUR_MOVE = 3.2;
const TOUR_HOLD = 1.6;

/** An island's hero pose (its own table, or Home Farm's when it has none), as a copy. */
export function heroPoseOf(island) {
  return { ...((island && island.poses && island.poses.hero) || HOME_POSES.hero) };
}

const shortestDelta = (from, to) => {
  const d = (to - from + Math.PI) % TAU;
  return (d < 0 ? d + TAU : d) - Math.PI;
};

// Two incommensurate sines: smooth, non-repeating-looking wobble in [-1, 1].
const wobble = (t, a, b, phase) => (Math.sin(t * a + phase) + 0.5 * Math.sin(t * b + phase * 2.3)) / 1.5;

// D10: another island's poses (look-samples commit 3541bc7 adds rig.setIsland; here the tables are per rig, not module state,
// so one page can open Home Farm after Market Town). `island` = { poses, field, win, tour } in the forms of the constants above;
// every part is optional and `poses` replaces the whole set. Home Farm passes none, so its numbers are untouched.
function applyIsland(tables, island) {
  if (island.poses) {
    for (const k of Object.keys(tables.POSES)) delete tables.POSES[k];
    Object.assign(tables.POSES, island.poses);
  }
  if (island.field) tables.LEGACY = { fillH: LEGACY_FILL_H, ...island.field };
  if (island.win) Object.assign(tables.WIN_POSE, island.win);
  if (island.tour) tables.TOUR.splice(0, tables.TOUR.length, ...island.tour);
}

export function createRig(ctx) {
  const { camera, canvas, scene } = ctx;
  const reduced = !!ctx.reducedMotion;
  const tables = { POSES: { ...HOME_POSES }, FIELD: { ...HOME_FIELD }, LEGACY: null, WIN_POSE: { ...HOME_WIN_POSE }, TOUR: [...HOME_TOUR] };
  if (ctx.island) applyIsland(tables, ctx.island);
  const { POSES, FIELD, WIN_POSE, TOUR } = tables;

  const goal = { tx: 0, ty: 0, tz: 0, distance: 78, azimuth: 0, elevation: 30 * DEG };
  const cur = { tx: 0, ty: 0, tz: 0, distance: 78, azimuth: 0, elevation: 30 * DEG };
  const fieldPose = { tx: 0, ty: 0, tz: 0, distance: 40, azimuth: 0, elevation: FIELD.elevation };

  const tweens = new Tweens();
  const basePos = new THREE.Vector3();
  const lookTarget = new THREE.Vector3();
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  let clock = 0;
  let lastInput = -Infinity;
  let scripted = false;
  // D1: set while a lesson step or challenge is open; the view then never drifts by itself, in any pose.
  let still = false;
  // Map: false leaves the canvas to the world map's own camera (this rig keeps its goal but reads no pointer or wheel).
  let inputOn = true;
  let activePose = null;
  let fieldDirty = false;
  let trauma = 0;
  // Pixels on the right covered by the code card (open) or its tab (folded); the picture slides left by half.
  let sideGoal = CARD_RESERVE_PX;
  let sideCur = CARD_RESERVE_PX;
  // Pixels on the left covered by a paper (the database Tables sheet); 0 on every other screen.
  let leftGoal = 0;
  let leftCur = 0;
  // A database task's close-up box (tables and Bossy), set while its tables stand on the floor; null: the island's own box.
  let boxOverride = null;
  // D4: pixels covered by the task sign at the top and the Run plank at the bottom; the picture slides down by half the difference.
  let topGoal = 0;
  let topCur = 0;
  let bottomGoal = 0;
  let bottomCur = 0;
  let minDist = MIN_DIST;
  // D4: the field (x0, z0, cols, rows) the current field pose was fitted to, to notice a step with another field.
  let fieldSig = '';
  let lastShift = 0;
  let lastShiftY = 0;
  let shakeT = 0;
  let viewW = 1;
  let viewH = 1;
  let lastFov = NaN;
  let lastAspect = NaN;

  const drag = { id: -1, mode: null, startX: 0, startY: 0, lastX: 0, lastY: 0, live: false };

  function copyState(dst, src) {
    dst.tx = src.tx;
    dst.ty = src.ty;
    dst.tz = src.tz;
    dst.distance = src.distance;
    dst.azimuth = src.azimuth;
    dst.elevation = src.elevation;
  }

  // ---- field pose: fit the tiles in use (plus a border and Bossy) into the area no paper covers ----

  let fitMinX = 0;
  let fitMaxX = 0;
  let fitMinY = 0;
  let fitMaxY = 0;
  let fitOk = true;
  let shiftX = 0;
  let shiftZ = 0;
  let fitPoints = [];
  let fitCx = 0;
  let fitCz = 0;
  let fitCy = FIELD.cy;

  // The tiles the world has laid now (ctx.field follows setField in place). null: the world wrote none and the island has its own fixed box.
  function currentField() {
    const f = ctx.field;
    if (f && f.cols > 0 && f.rows > 0) return f;
    return tables.LEGACY ? null : WHOLE_FIELD;
  }

  const signatureOf = (f) => (f ? `${f.x0},${f.z0},${f.cols},${f.rows}` : 'island');

  // An island's own fixed box (its challenge field): the four corners on the ground.
  function legacyPoints(L) {
    const y = L.cy ?? 0;
    return [
      [L.cx - L.halfW, y, L.cz - L.halfD],
      [L.cx + L.halfW, y, L.cz - L.halfD],
      [L.cx - L.halfW, y, L.cz + L.halfD],
      [L.cx + L.halfW, y, L.cz + L.halfD],
    ];
  }

  // The points that must be seen: the tiles plus the border on the ground, and the top of Bossy (about 2.6 m tall, plus the 0.8 m of a hop or a hover), who stands on tile (0, 0).
  function fieldPoints(f) {
    const x0 = f.x0 - FIELD.border;
    const x1 = f.x0 + f.cols + FIELD.border;
    const z0 = f.z0 - FIELD.border;
    const z1 = f.z0 + f.rows + FIELD.border;
    const y = FIELD.cy;
    return [
      [x0, y, z0],
      [x1, y, z0],
      [x0, y, z1],
      [x1, y, z1],
      [f.x0 + 0.5, y + FIELD.bossyHeight, f.z0 + 0.5],
      // The four rotors of the drone-pack: hubs at x +-1.45, z -1.0 and -0.1, blades and haze 0.42 m wide, as high as his head.
      [f.x0 + 0.5 - BOSSY_HALF_SPAN, y + FIELD.bossyHeight, f.z0 + 0.5 - 1.42],
      [f.x0 + 0.5 + BOSSY_HALF_SPAN, y + FIELD.bossyHeight, f.z0 + 0.5 - 1.42],
      [f.x0 + 0.5 - BOSSY_HALF_SPAN, y + FIELD.bossyHeight, f.z0 + 0.5 + 0.32],
      [f.x0 + 0.5 + BOSSY_HALF_SPAN, y + FIELD.bossyHeight, f.z0 + 0.5 + 0.32],
    ];
  }

  function projectField(d, sx, sz, tanV, tanH) {
    const sinE = Math.sin(FIELD.elevation);
    const cosE = Math.cos(FIELD.elevation);
    const px = fitCx + sx;
    const py = fitCy + d * sinE;
    const pz = fitCz + sz + d * cosE;
    fitMinX = Infinity;
    fitMaxX = -Infinity;
    fitMinY = Infinity;
    fitMaxY = -Infinity;
    fitOk = true;
    for (const q of fitPoints) {
      const vx = q[0] - px;
      const vy = q[1] - py;
      const vz = q[2] - pz;
      const depth = -vy * sinE - vz * cosE;
      if (depth < 0.01) {
        fitOk = false;
        return;
      }
      const nx = vx / (depth * tanH);
      const ny = (vy * cosE - vz * sinE) / (depth * tanV);
      if (nx < fitMinX) fitMinX = nx;
      if (nx > fitMaxX) fitMaxX = nx;
      if (ny < fitMinY) fitMinY = ny;
      if (ny > fitMaxY) fitMaxY = ny;
    }
  }

  // Shifts the target so the projected box is centred on (wantX, 0) in NDC.
  function centreField(d, wantX, tanV, tanH) {
    const sinE = Math.sin(FIELD.elevation);
    shiftX = 0;
    shiftZ = 0;
    for (let i = 0; i < 8; i++) {
      projectField(d, shiftX, shiftZ, tanV, tanH);
      if (!fitOk) return;
      shiftX += ((fitMinX + fitMaxX) * 0.5 - wantX) * d * tanH;
      shiftZ -= ((fitMinY + fitMaxY) * 0.5) * d * tanV / sinE;
    }
    projectField(d, shiftX, shiftZ, tanV, tanH);
  }

  function computeFieldPose() {
    const tanV = Math.tan(camera.fov * DEG * 0.5);
    const tanH = tanV * camera.aspect;
    const f = currentField();
    const L = boxOverride ?? tables.LEGACY;
    fieldSig = signatureOf(f);
    fitPoints = f ? fieldPoints(f) : legacyPoints(L);
    fitCx = f ? f.x0 + f.cols / 2 : L.cx;
    fitCz = f ? f.z0 + f.rows / 2 : L.cz;
    fitCy = f ? FIELD.cy : (L.cy ?? 0);
    // Sized to fit the area the sign, the clipboard and the plank leave free; the slide in update() centres it there.
    const freeW = Math.max(viewW - sideGoal - leftGoal, viewW * (leftGoal > 0 ? 0.15 : 0.4));
    const freeH = Math.max(viewH - topGoal - bottomGoal, viewH * 0.4);
    const wantX = 0;
    // A small field fills more of the free area than the whole 12 x 8 one, which keeps today's fill.
    const boxW = f ? f.cols + 2 * FIELD.border : 0;
    const t = clamp((boxW - FIELD.small.box) / (FIELD.big.box - FIELD.small.box), 0, 1);
    const fillW = f ? FIELD.small.fillW + (FIELD.big.fillW - FIELD.small.fillW) * t : L.fillW;
    const fillH = f ? FIELD.small.fillH + (FIELD.big.fillH - FIELD.small.fillH) * t : L.fillH;
    const maxW = Math.min(fillW * 2 * (freeW / viewW), (2 * Math.max(freeW - 2 * FIELD_AIR_PX, 0)) / viewW);
    const maxH = Math.min(fillH * 2 * (freeH / viewH), (2 * Math.max(freeH - 2 * FIELD_AIR_PX, 0)) / viewH);

    let lo = 3;
    let hi = 600;
    for (let i = 0; i < 32; i++) {
      const mid = (lo + hi) * 0.5;
      centreField(mid, wantX, tanV, tanH);
      if (fitOk && fitMaxX - fitMinX <= maxW && fitMaxY - fitMinY <= maxH) hi = mid;
      else lo = mid;
    }
    const d = clamp(hi, f ? FIELD_MIN_DIST : MIN_DIST, MAX_DIST);
    centreField(d, wantX, tanV, tanH);
    fieldPose.tx = fitCx + shiftX;
    fieldPose.ty = fitCy;
    fieldPose.tz = fitCz + shiftZ;
    fieldPose.distance = d;
    fieldPose.azimuth = 0;
    fieldPose.elevation = FIELD.elevation;
    // The player may zoom in as far as the field view itself stands.
    minDist = Math.min(MIN_DIST, d);
    return fieldPose;
  }

  // A whole-island pose backs away, never closer than drawn, until `span` metres fit beside the code card.
  const fitted = { tx: 0, ty: 0, tz: 0, distance: 0, azimuth: 0, elevation: 0 };
  function fitPose(src) {
    if (!src || !src.span) return src;
    copyState(fitted, src);
    const tanV = Math.tan(camera.fov * DEG * 0.5);
    const freeW = Math.max(viewW - sideGoal - leftGoal, viewW * (leftGoal > 0 ? 0.15 : 0.4));
    const need = (src.span * viewH) / (2 * tanV * SPAN_FILL * freeW);
    fitted.distance = clamp(Math.max(src.distance, need), MIN_DIST, MAX_DIST);
    return fitted;
  }

  function poseState(name) {
    if (name === 'field') return computeFieldPose();
    minDist = MIN_DIST;
    return fitPose(POSES[name] || null);
  }

  // ---- scripted moves ----

  function cancelScript() {
    tweens.clear();
    scripted = false;
  }

  function finishScript() {
    scripted = false;
  }

  function cut(dest) {
    copyState(goal, dest);
    goal.azimuth = cur.azimuth + shortestDelta(cur.azimuth, dest.azimuth);
    copyState(cur, goal);
  }

  // Tweens goal from the current view to dest along the shortest azimuth path.
  function moveTo(dest, duration, easeFn, onDone) {
    copyState(goal, cur);
    if (reduced) {
      cut(dest);
      if (onDone) onDone();
      return;
    }
    tweens.to(
      goal,
      {
        tx: dest.tx,
        ty: dest.ty,
        tz: dest.tz,
        distance: dest.distance,
        azimuth: goal.azimuth + shortestDelta(goal.azimuth, dest.azimuth),
        elevation: dest.elevation,
      },
      { duration, ease: easeFn, onDone },
    );
  }

  function hold(seconds, onDone) {
    tweens.to({ t: 0 }, { t: 1 }, { duration: seconds, ease: ease.linear, onDone });
  }

  function startScript() {
    cancelScript();
    scripted = true;
  }

  function scriptedPose(name, duration) {
    const dest = poseState(name);
    if (!dest) return false;
    startScript();
    activePose = name;
    fieldDirty = false;
    moveTo(dest, duration, ease.inOutCubic, finishScript);
    return true;
  }

  function pose(name, opts = {}) {
    const dest = poseState(name);
    if (!dest) return false;
    if (opts.instant || reduced) {
      cancelScript();
      activePose = name;
      fieldDirty = false;
      cut(dest);
      return true;
    }
    return scriptedPose(name, 1.4);
  }

  function glideIn() {
    cancelScript();
    activePose = 'hero';
    if (reduced) {
      cut(fitPose(POSES.hero));
      return;
    }
    copyState(cur, GLIDE_START);
    copyState(goal, GLIDE_START);
    scripted = true;
    moveTo(fitPose(POSES.hero), 5.0, ease.inOutCubic, finishScript);
  }

  function focusField() {
    scriptedPose('field', 1.1);
  }

  function reset() {
    scriptedPose('hero', 1.2);
  }

  function holdStill(on) {
    still = !!on;
  }

  function pullBackWin() {
    startScript();
    activePose = null;
    if (reduced) {
      cut(fitPose(WIN_POSE));
      finishScript();
      return;
    }
    moveTo(fitPose(WIN_POSE), 2.4, ease.inOutCubic, () => {
      tweens.to(goal, { azimuth: goal.azimuth + 40 * DEG }, { duration: 6, ease: ease.inOutSine, onDone: finishScript });
    });
  }

  function flyTo(point) {
    startScript();
    activePose = null;
    const dest = {
      tx: point.x,
      ty: point.y,
      tz: point.z,
      distance: clamp(cur.distance * 0.6, MIN_DIST, 60),
      azimuth: cur.azimuth,
      elevation: cur.elevation,
    };
    moveTo(dest, 0.9, ease.outCubic, finishScript);
  }

  function tour() {
    startScript();
    const moveTime = reduced ? 0 : TOUR_MOVE;
    // Under reduced motion each leg is a cut, so the hold absorbs the move time.
    const holdTime = reduced ? TOUR_MOVE + TOUR_HOLD : TOUR_HOLD;
    let i = 0;
    const leg = () => {
      const name = TOUR[i];
      activePose = name;
      const last = i === TOUR.length - 1;
      i += 1;
      moveTo(poseState(name), moveTime, ease.inOutCubic, () => {
        if (last) finishScript();
        else hold(holdTime, leg);
      });
    };
    leg();
  }

  // ---- user input ----

  function markInput() {
    cancelScript();
    activePose = null;
    fieldDirty = false;
    lastInput = clock;
  }

  function orbitBy(dAz, dEl) {
    goal.azimuth += dAz;
    goal.elevation = clamp(goal.elevation + dEl, MIN_EL, MAX_EL);
  }

  function zoomBy(factor) {
    goal.distance = clamp(goal.distance * factor, minDist, MAX_DIST);
  }

  function panBy(dxPx, dyPx) {
    const metresPerPx = (2 * cur.distance * Math.tan(camera.fov * DEG * 0.5)) / Math.max(1, viewH);
    const sa = Math.sin(cur.azimuth);
    const ca = Math.cos(cur.azimuth);
    const rx = -dxPx * metresPerPx;
    const fw = dyPx * metresPerPx;
    const prevR = Math.hypot(goal.tx, goal.tz);
    let nx = goal.tx + ca * rx - sa * fw;
    let nz = goal.tz - sa * rx - ca * fw;
    // Never push the target farther out than the 30 m ring, but do not snap back a
    // target that a pose or fly-to already placed beyond it.
    const limit = Math.max(PAN_RADIUS, prevR);
    const r = Math.hypot(nx, nz);
    if (r > limit) {
      nx *= limit / r;
      nz *= limit / r;
    }
    goal.tx = nx;
    goal.tz = nz;
  }

  function onPointerDown(e) {
    if (!inputOn || drag.id !== -1) return;
    let mode = null;
    if (e.button === 0) mode = e.shiftKey ? 'pan' : 'orbit';
    else if (e.button === 2 || e.button === 1) mode = 'pan';
    if (!mode) return;
    drag.id = e.pointerId;
    drag.mode = mode;
    drag.startX = drag.lastX = e.clientX;
    drag.startY = drag.lastY = e.clientY;
    drag.live = false;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Capture can fail if the pointer is already gone; the drag still works while over the canvas.
    }
  }

  function onPointerMove(e) {
    if (!inputOn || e.pointerId !== drag.id) return;
    if (!drag.live) {
      if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < DRAG_THRESHOLD_PX) return;
      drag.live = true;
    }
    const dx = e.clientX - drag.lastX;
    const dy = e.clientY - drag.lastY;
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
    markInput();
    if (drag.mode === 'orbit') orbitBy(-dx * ORBIT_AZ_PER_PX, dy * ORBIT_EL_PER_PX);
    else panBy(dx, dy);
  }

  function endDrag(e) {
    if (e.pointerId !== drag.id) return;
    if (drag.live) lastInput = clock;
    drag.id = -1;
    drag.mode = null;
    drag.live = false;
    if (canvas.hasPointerCapture && canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
  }

  function onWheel(e) {
    if (!inputOn) return;
    e.preventDefault();
    let dy = e.deltaY;
    if (e.deltaMode === 1) dy *= 16;
    else if (e.deltaMode === 2) dy *= viewH;
    markInput();
    zoomBy(Math.exp(dy * WHEEL_RATE));
  }

  function pickable(obj) {
    if (!obj.isMesh) return false;
    for (let o = obj; o; o = o.parent) {
      if (!o.visible || (o.userData && o.userData.noPick)) return false;
    }
    return true;
  }

  function onDblClick(e) {
    if (!inputOn) return;
    markInput();
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    camera.updateMatrixWorld();
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(scene.children, true);
    for (const hit of hits) {
      if (pickable(hit.object)) {
        flyTo(hit.point);
        return;
      }
    }
  }

  function onContextMenu(e) {
    if (!inputOn) return;
    e.preventDefault();
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('lostpointercapture', endDrag);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('dblclick', onDblClick);
  canvas.addEventListener('contextmenu', onContextMenu);

  // ---- frame ----

  function isUserActive() {
    return drag.live || clock - lastInput < IDLE_AFTER;
  }

  function update(dtIn) {
    const dt = Math.max(0, dtIn || 0);
    clock += dt;

    tweens.update(dt);

    // The window or the card changed size while a whole-island view is showing: fit it again.
    if (fieldDirty && activePose && POSES[activePose]?.span && !scripted) {
      fieldDirty = false;
      goal.distance = fitPose(POSES[activePose]).distance;
    }
    if (fieldDirty && activePose === 'field' && !scripted) {
      fieldDirty = false;
      const f = computeFieldPose();
      goal.tx = f.tx;
      goal.ty = f.ty;
      goal.tz = f.tz;
      goal.distance = f.distance;
      goal.azimuth = goal.azimuth + shortestDelta(goal.azimuth, f.azimuth);
      goal.elevation = f.elevation;
    }

    // D4: the open step lays another field (the replay's setField changed ctx.field): the camera glides to the new one.
    if (activePose === 'field' && fieldSig !== signatureOf(currentField())) scriptedPose('field', 1.1);

    // The game view stays still so the field reads; drift resumes once the player leaves it.
    if (!reduced && !scripted && !still && activePose !== 'field' && !isUserActive()) goal.azimuth += DRIFT_RATE * dt;

    if (scripted) {
      copyState(cur, goal);
    } else {
      const k = 1 - Math.exp(-dt * DAMP_RATE);
      cur.tx += (goal.tx - cur.tx) * k;
      cur.ty += (goal.ty - cur.ty) * k;
      cur.tz += (goal.tz - cur.tz) * k;
      cur.distance += (goal.distance - cur.distance) * k;
      cur.azimuth += (goal.azimuth - cur.azimuth) * k;
      cur.elevation += (goal.elevation - cur.elevation) * k;
    }

    const ce = Math.cos(cur.elevation);
    lookTarget.set(cur.tx, cur.ty, cur.tz);
    basePos.set(
      cur.tx + cur.distance * Math.sin(cur.azimuth) * ce,
      cur.ty + cur.distance * Math.sin(cur.elevation),
      cur.tz + cur.distance * Math.cos(cur.azimuth) * ce,
    );
    camera.position.copy(basePos);
    camera.up.set(0, 1, 0);
    camera.lookAt(lookTarget);

    trauma = Math.max(0, trauma - TRAUMA_DECAY * dt);
    if (!reduced && trauma > 0) {
      shakeT += dt;
      const s = trauma * trauma;
      camera.position.x += SHAKE_POS * s * wobble(shakeT, 31.0, 47.3, 0.0);
      camera.position.y += SHAKE_POS * s * wobble(shakeT, 37.7, 53.1, 1.3);
      camera.position.z += SHAKE_POS * s * wobble(shakeT, 29.3, 43.9, 2.9);
      camera.rotateZ(SHAKE_ROLL * s * wobble(shakeT, 23.1, 41.7, 4.1));
    }

    let dirty = false;
    if (camera.near !== NEAR || camera.far !== FAR) {
      camera.near = NEAR;
      camera.far = FAR;
      dirty = true;
    }
    if (camera.fov !== lastFov || camera.aspect !== lastAspect) {
      lastFov = camera.fov;
      lastAspect = camera.aspect;
      dirty = true;
    }
    if (dirty) camera.updateProjectionMatrix();

    // Slide the whole picture sideways so the island sits in the middle of the space the card leaves free.
    // D4: and down or up by half of what the sign covers more than the plank, so it sits in the middle of the free band.
    const ease7 = reduced ? 1 : 1 - Math.exp(-dt * 7);
    sideCur += (sideGoal - sideCur) * ease7;
    if (Math.abs(sideGoal - sideCur) < 0.3) sideCur = sideGoal;
    topCur += (topGoal - topCur) * ease7;
    if (Math.abs(topGoal - topCur) < 0.3) topCur = topGoal;
    bottomCur += (bottomGoal - bottomCur) * ease7;
    if (Math.abs(bottomGoal - bottomCur) < 0.3) bottomCur = bottomGoal;
    leftCur += (leftGoal - leftCur) * ease7;
    if (Math.abs(leftGoal - leftCur) < 0.3) leftCur = leftGoal;
    const shift = Math.round((sideCur - leftCur) * 0.5);
    const shiftY = -Math.round((topCur - bottomCur) * 0.5);
    if (shift !== lastShift || shiftY !== lastShiftY || dirty) {
      lastShift = shift;
      lastShiftY = shiftY;
      if (shift === 0 && shiftY === 0) camera.clearViewOffset();
      else camera.setViewOffset(viewW, viewH, shift, shiftY, viewW, viewH);
    }
  }

  // D4: what the papers cover, in px from each window edge (right: the clipboard or its tab, top: the task sign, bottom:
  // the Run plank). A side left out stays as it is. `snap` takes the new area at once, with no slide.
  function setReserve(reserve, opts = {}) {
    const side = reserve.right === undefined ? sideGoal : clamp(Number(reserve.right) || 0, 0, viewW * 0.6);
    const top = reserve.top === undefined ? topGoal : clamp(Number(reserve.top) || 0, 0, viewH * 0.4);
    const bottom = reserve.bottom === undefined ? bottomGoal : clamp(Number(reserve.bottom) || 0, 0, viewH * 0.4);
    const left = reserve.left === undefined ? leftGoal : clamp(Number(reserve.left) || 0, 0, viewW * 0.5);
    if (side === sideGoal && top === topGoal && bottom === bottomGoal && left === leftGoal) return;
    sideGoal = side;
    leftGoal = left;
    topGoal = top;
    bottomGoal = bottom;
    fieldDirty = true;
    if (!opts.snap) return;
    sideCur = side;
    leftCur = left;
    topCur = top;
    bottomCur = bottom;
    if (activePose === 'field') pose('field', { instant: true });
  }

  // The database task's close-up box: { cx, cz, halfW, halfD, fillW, fillH }, or null for the island's own. The camera glides to it.
  function setFieldBox(box) {
    boxOverride = box ? { fillH: 0.8, ...box } : null;
    fieldDirty = true;
  }

  function setSideReserve(px) {
    setReserve({ right: px });
  }

  function resize(w, h) {
    if (!(w > 0 && h > 0)) return;
    viewW = w;
    viewH = h;
    camera.aspect = w / h;
    fieldDirty = true;
  }

  function nudge(dAzDeg = 0, dElDeg = 0, zoomFactor = 1) {
    markInput();
    orbitBy(dAzDeg * DEG, dElDeg * DEG);
    if (zoomFactor > 0) zoomBy(zoomFactor);
  }

  function addTrauma(amount) {
    if (reduced) return;
    trauma = clamp(trauma + (amount || 0), 0, 1);
  }

  function dispose() {
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerup', endDrag);
    canvas.removeEventListener('pointercancel', endDrag);
    canvas.removeEventListener('lostpointercapture', endDrag);
    canvas.removeEventListener('wheel', onWheel);
    canvas.removeEventListener('dblclick', onDblClick);
    canvas.removeEventListener('contextmenu', onContextMenu);
    tweens.clear();
    scripted = false;
    drag.id = -1;
    drag.live = false;
  }

  resize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight);
  copyState(goal, POSES.hero);
  copyState(cur, POSES.hero);
  activePose = 'hero';
  update(0);

  return {
    setIsland(island) {
      applyIsland(tables, island);
      copyState(goal, POSES.hero);
      copyState(cur, POSES.hero);
      update(0);
    },
    update,
    pose,
    glideIn,
    focusField,
    holdStill,
    setInput(on) {
      inputOn = !!on;
      if (!inputOn) {
        drag.id = -1;
        drag.live = false;
      }
    },
    pullBackWin,
    tour,
    flyTo,
    reset,
    resize,
    setSideReserve,
    setFieldBox,
    setReserve,
    nudge,
    addTrauma,
    dispose,
    distanceTo(v) {
      return basePos.distanceTo(v);
    },
    get userActive() {
      return isUserActive();
    },
    get zoom01() {
      return clamp((cur.distance - MIN_DIST) / (MAX_DIST - MIN_DIST), 0, 1);
    },
    get busy() {
      return scripted;
    },
    get state() {
      let az = ((cur.azimuth / DEG + 180) % 360 + 360) % 360 - 180;
      if (az === -180) az = 180;
      return {
        target: [cur.tx, cur.ty, cur.tz],
        distance: cur.distance,
        azimuth: az,
        elevation: cur.elevation / DEG,
        activePose,
      };
    },
  };
}
