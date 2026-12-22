// Ported as written from the founder-approved look sample (look-samples commit 6362a5d, shared/camera.js). Changes: D0, D10, and D1 (holdStill: no idle drift while a lesson step or challenge is open). To re-sync: copy the file again and re-apply the named changes.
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
const HOME_FIELD = { cx: 0, cy: 0.5, cz: 5, halfW: 7, halfD: 5, elevation: 50 * DEG, fillW: 0.78, fillH: 0.7 };

const HOME_POSES = {
  hero: { tx: 0.15, ty: 4, tz: 0.35, distance: 104, azimuth: 25 * DEG, elevation: 9 * DEG, span: 48 },
  windmill: { tx: -11, ty: 7.5, tz: -8, distance: 34, azimuth: 28 * DEG, elevation: 13 * DEG },
  under: { tx: 0, ty: -8, tz: 0, distance: 70, azimuth: 40 * DEG, elevation: -14 * DEG },
  waterfall: { tx: 18, ty: -5, tz: 10, distance: 38, azimuth: 62 * DEG, elevation: 9 * DEG },
  wide: { tx: 0, ty: 0, tz: 0, distance: 120, azimuth: 15 * DEG, elevation: 22 * DEG, span: 48 },
};
const GLIDE_START = { tx: 0, ty: -6, tz: 0, distance: 100, azimuth: -55 * DEG, elevation: -10 * DEG };
const HOME_WIN_POSE = { tx: 0, ty: 0, tz: 0, distance: 96, azimuth: 5 * DEG, elevation: 16 * DEG, span: 48 };
// Share of the free width (the window minus the code card) a whole-island view may fill.
const SPAN_FILL = 0.86;
const HOME_TOUR = ['hero', 'windmill', 'field', 'waterfall', 'under', 'wide', 'hero'];
const TOUR_MOVE = 3.2;
const TOUR_HOLD = 1.6;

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
  if (island.field) Object.assign(tables.FIELD, island.field);
  if (island.win) Object.assign(tables.WIN_POSE, island.win);
  if (island.tour) tables.TOUR.splice(0, tables.TOUR.length, ...island.tour);
}

export function createRig(ctx) {
  const { camera, canvas, scene } = ctx;
  const reduced = !!ctx.reducedMotion;
  const tables = { POSES: { ...HOME_POSES }, FIELD: { ...HOME_FIELD }, WIN_POSE: { ...HOME_WIN_POSE }, TOUR: [...HOME_TOUR] };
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
  let activePose = null;
  let fieldDirty = false;
  let trauma = 0;
  // Pixels on the right covered by the code card (open) or its tab (folded); the picture slides left by half.
  let sideGoal = CARD_RESERVE_PX;
  let sideCur = CARD_RESERVE_PX;
  let lastShift = 0;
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

  // ---- field pose: fit the 14 x 10 m field-plus-border into the area left of the code card ----

  let fitMinX = 0;
  let fitMaxX = 0;
  let fitMinY = 0;
  let fitMaxY = 0;
  let fitOk = true;
  let shiftX = 0;
  let shiftZ = 0;

  function projectField(d, sx, sz, tanV, tanH) {
    const sinE = Math.sin(FIELD.elevation);
    const cosE = Math.cos(FIELD.elevation);
    const px = FIELD.cx + sx;
    const py = FIELD.cy + d * sinE;
    const pz = FIELD.cz + sz + d * cosE;
    fitMinX = Infinity;
    fitMaxX = -Infinity;
    fitMinY = Infinity;
    fitMaxY = -Infinity;
    fitOk = true;
    for (let i = 0; i < 4; i++) {
      const qx = FIELD.cx + (i & 1 ? FIELD.halfW : -FIELD.halfW);
      const qz = FIELD.cz + (i & 2 ? FIELD.halfD : -FIELD.halfD);
      const vx = qx - px;
      const vy = -py;
      const vz = qz - pz;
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

  // Shifts the target so the projected rectangle is centred on (wantX, 0) in NDC.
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
    // Sized to fit the width the code card leaves free; the sideways slide in update() centres it there.
    const freeW = Math.max(viewW - sideGoal, viewW * 0.4);
    const freeFrac = freeW / viewW;
    const wantX = 0;
    const maxW = FIELD.fillW * 2 * freeFrac;
    const maxH = FIELD.fillH * 2;

    let lo = 10;
    let hi = 600;
    for (let i = 0; i < 32; i++) {
      const mid = (lo + hi) * 0.5;
      centreField(mid, wantX, tanV, tanH);
      if (fitOk && fitMaxX - fitMinX <= maxW && fitMaxY - fitMinY <= maxH) hi = mid;
      else lo = mid;
    }
    const d = clamp(hi, MIN_DIST, MAX_DIST);
    centreField(d, wantX, tanV, tanH);
    fieldPose.tx = FIELD.cx + shiftX;
    fieldPose.ty = FIELD.cy;
    fieldPose.tz = FIELD.cz + shiftZ;
    fieldPose.distance = d;
    fieldPose.azimuth = 0;
    fieldPose.elevation = FIELD.elevation;
    return fieldPose;
  }

  // A whole-island pose backs away, never closer than drawn, until `span` metres fit beside the code card.
  const fitted = { tx: 0, ty: 0, tz: 0, distance: 0, azimuth: 0, elevation: 0 };
  function fitPose(src) {
    if (!src || !src.span) return src;
    copyState(fitted, src);
    const tanV = Math.tan(camera.fov * DEG * 0.5);
    const freeW = Math.max(viewW - sideGoal, viewW * 0.4);
    const need = (src.span * viewH) / (2 * tanV * SPAN_FILL * freeW);
    fitted.distance = clamp(Math.max(src.distance, need), MIN_DIST, MAX_DIST);
    return fitted;
  }

  function poseState(name) {
    if (name === 'field') return computeFieldPose();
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
    goal.distance = clamp(goal.distance * factor, MIN_DIST, MAX_DIST);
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
    if (drag.id !== -1) return;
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
    if (e.pointerId !== drag.id) return;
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
    sideCur += (sideGoal - sideCur) * (reduced ? 1 : 1 - Math.exp(-dt * 7));
    if (Math.abs(sideGoal - sideCur) < 0.3) sideCur = sideGoal;
    const shift = Math.round(sideCur * 0.5);
    if (shift !== lastShift || dirty) {
      lastShift = shift;
      if (shift === 0) camera.clearViewOffset();
      else camera.setViewOffset(viewW, viewH, shift, 0, viewW, viewH);
    }
  }

  function setSideReserve(px) {
    const next = clamp(Number(px) || 0, 0, viewW * 0.6);
    if (next === sideGoal) return;
    sideGoal = next;
    fieldDirty = true;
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
    pullBackWin,
    tour,
    flyTo,
    reset,
    resize,
    setSideReserve,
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
