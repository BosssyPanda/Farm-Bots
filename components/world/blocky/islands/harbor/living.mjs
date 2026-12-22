// Ported as written from the founder-approved look sample (look-samples commit 587a904, blocky/islands/harbor/living.js). Changes: D0. D19 (unused names removed for lint, no change in behaviour). To re-sync: copy the file again and re-apply the named changes.
// The living world of Harbor Warehouse, moved cheaply from one update(dt, t, env). Nothing here builds geometry: it only sets
// position, rotation, scale and visibility on the groups moveParts.js built, and it allocates nothing per frame (all state is
// plain records made once), so tools/harbor-demo-check.mjs can run it with the real world and time it.
//
//   crane      the jib swings +-12 degrees over 14 s; cable, hook and crate hang from one pendulum that lags the swing; the red
//              lamp blinks at 1 Hz (its glow follows); setGoldLift(k) hoists the hook for the finale's golden crate
//   boats      every boat is placed by its record (x, z, yaw) and bobs 0.15 m at 0.3 Hz with a little roll and pitch. Boats 5, 6
//              and 7 (the basin) drift and, now and then, cruise a short route: boat 7 sails up the link to the channel mouth,
//              holds, and sails back. The demo takes a boat over by setting boat.owner = 'demo' and writing x, z, yaw itself
//   flags      the harbourmaster's four signal flags, the boats' numbered flags, the warehouse vane and hoist, the kiosk bell
//   gulls      the seven on the mooring posts: head turns; every 25 to 55 s one takes off, circles once (a 3.6 m ring over the
//              water, 3 to 5 m up, banking) and lands on its post again; one flies off if Bossy comes within 2 m; at most two
//              fly at once. A gull in flight is its spread-wing twin (gull.fly); burstGulls() sends every perched gull up
//   crabs      scuttle 1 to 2 m along the pier wall (they turn to face the sea first), pause 3 to 8 s; wave their claws at the win
//   cat        breathes, twitches its tail and ears, stretches every 20 to 30 s, lifts its head toward Bossy within 12 m
//   seals      surface, look around, bark (head back, jaw open), dive and come up again
//
// Under reduced motion (ctx.reducedMotion): every swing and bob is 30 percent of its size; the boats do not cruise, the gulls stay
// on their posts, the seals stay up, the crabs stay put. Nothing flies.

import { mulberry32 } from '../../shared/util.mjs';
import { srgb } from '../../shared/fx.mjs';

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const WATER_Y = -0.1;
const wrap = (a) => a - TAU * Math.floor((a + Math.PI) / TAU);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, v) => {
  const k = clamp((v - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};
const SPLASH = srgb(0xdfeef7);

// Where the idle boats may cruise (metres): the basin water is x 11 .. 20.5, z -4 .. 3.5; the link is x 6 .. 10.5, z 1 .. 2.5.
const ROUTES = {
  5: { pts: [[13.5, -2.5], [14.9, -2.95], [15.9, -2.9]], speed: 0.45, hold: 4, first: 56, every: 95 },
  6: { pts: [[19, -1.75], [18.2, -3], [16.6, -3.15]], speed: 0.45, hold: 5, first: 33, every: 80 },
  7: { pts: [[19, 2.5], [16.6, 3.1], [13.4, 2.4], [10.6, 1.75], [8.2, 1.75]], speed: 0.55, hold: 5, first: 14, every: 75 },
};

export function createLiving({ parts, cast, life, glows = {}, bossy, pools = null, audio = null, reduced = false, seed = 4417 }) {
  const rnd = mulberry32(seed);
  const amp = reduced ? 0.3 : 1;
  let cheering = false;
  let cheerT = 0;
  let night = 0.75;

  // ------------------------------------------------------------------------------------------------ crane
  const crane = parts.crane;
  const cr = { lampOn: true, swing: 0, tilt: 0, gold: 0 };
  crane.setLamp(true);

  function updateCrane(dt, t) {
    // the swing: +-12 degrees over 14 s
    const s = Math.sin((t * TAU) / 14) * 12 * DEG * amp;
    const v = (s - cr.swing) / Math.max(dt, 1e-4);
    cr.swing = s;
    // the pendulum: the crate leans against the swing's speed and lags it, with a little wobble of its own
    const target = -v * 0.55 + Math.sin(t * 2.3) * 0.012 * amp;
    cr.tilt += (target - cr.tilt) * Math.min(1, dt * 2.6);
    // the hoist of the finale: the cable shortens by up to 3.6 m and the hook and crate climb with it
    const lift = cr.gold;
    crane.swing.rotation.y = s;
    crane.pendulum.rotation.set(cr.tilt * 0.7, 0, cr.tilt * 0.7);
    crane.cable.scale.y = 1 - 0.9 * lift + Math.sin(t * 0.9) * 0.01 * amp;
    crane.hook.position.y = crane.hook.userData.rest.position.y + 3.6 * lift;
    crane.crate.position.y = crane.crate.userData.rest.position.y + 3.6 * lift;
    // the red lamp: on for half of every second
    const on = (t % 1) < 0.5;
    if (on !== cr.lampOn) {
      cr.lampOn = on;
      crane.setLamp(on);
      if (glows.craneLamp) life.setGlowPower(glows.craneLamp, on ? 1 : 0.1);
    }
  }

  // ------------------------------------------------------------------------------------------------ boats
  const boats = parts.boats.map((b, i) => {
    const route = ROUTES[b.n];
    return {
      b,
      i,
      n: b.n,
      owner: 'ambient', // 'demo' while the run moves it
      x: b.group.position.x,
      z: b.group.position.z,
      yaw: b.yaw,
      hx: b.group.position.x,
      hz: b.group.position.z,
      hyaw: b.yaw,
      ph: rnd() * TAU,
      speed: 0, // m/s along its heading, for the pitch of a boat under way
      show: 1, // 0 hides it (the reduced-motion swap, a boat that has left)
      bellAmp: 0,
      bellPh: 0,
      route: route || null,
      mode: 0, // 0 rest, 1 out, 2 hold, 3 back
      seg: 0,
      holdT: 0,
      next: route ? route.first + rnd() * 6 : Infinity,
      lastX: b.group.position.x,
      lastZ: b.group.position.z,
    };
  });

  function steer(c, tx, tz, dt, speed, turn = 1.6) {
    const dx = tx - c.x;
    const dz = tz - c.z;
    const d = Math.hypot(dx, dz);
    if (d < 1e-4) return 0;
    const want = Math.atan2(dx, dz);
    c.yaw = wrap(c.yaw + wrap(want - c.yaw) * Math.min(1, dt * turn));
    // slow down while the bow is still coming round
    const align = clamp(1 - Math.abs(wrap(want - c.yaw)) / 0.9, 0, 1);
    const step = Math.min(d, speed * align * dt);
    c.x += (dx / d) * step;
    c.z += (dz / d) * step;
    c.speed = step / Math.max(dt, 1e-4);
    return d - step;
  }

  function updateAmbientBoat(c, dt, t) {
    const r = c.route;
    if (!r) {
      // queue boats: a tiny sway about their slot
      c.x = c.hx + Math.sin(t * 0.21 + c.ph) * 0.05 * amp;
      c.yaw = c.hyaw + Math.sin(t * 0.17 + c.ph * 2) * 0.05 * amp;
      c.speed = 0;
      return;
    }
    if (c.mode === 0) {
      // drifting at anchor
      const tx = c.hx + Math.sin(t * 0.13 + c.ph) * 0.35 * amp;
      const tz = c.hz + Math.sin(t * 0.1 + c.ph * 1.7) * 0.3 * amp;
      c.x += (tx - c.x) * Math.min(1, dt * 1.5);
      c.z += (tz - c.z) * Math.min(1, dt * 1.5);
      c.yaw = wrap(c.yaw + wrap(c.hyaw + Math.sin(t * 0.17 + c.ph * 2.3) * 0.2 * amp - c.yaw) * Math.min(1, dt * 1.5));
      c.speed = 0;
      if (!reduced && t >= c.next && !cheering) {
        c.mode = 1;
        c.seg = 1;
      }
      return;
    }
    if (c.mode === 1 || c.mode === 3) {
      const tgt = r.pts[c.seg];
      const left = steer(c, tgt[0], tgt[1], dt, r.speed);
      if (left < 0.12) {
        if (c.mode === 1) {
          if (c.seg === r.pts.length - 1) {
            c.mode = 2;
            c.holdT = r.hold;
          } else c.seg += 1;
        } else if (c.seg === 0) {
          c.mode = 0;
          c.next = t + r.every * (0.8 + rnd() * 0.4);
          c.hx = c.x;
          c.hz = c.z;
          c.hyaw = c.yaw;
        } else c.seg -= 1;
      }
      return;
    }
    // hold: the bow swings slowly toward where it will go next
    c.holdT -= dt;
    c.speed = 0;
    const back = r.pts[r.pts.length - 2];
    const want = Math.atan2(back[0] - c.x, back[1] - c.z);
    c.yaw = wrap(c.yaw + wrap(want - c.yaw) * Math.min(1, dt * 0.9));
    if (c.holdT <= 0) {
      c.mode = 3;
      c.seg = r.pts.length - 2;
    }
  }

  function updateBoat(c, dt, t) {
    if (c.owner === 'ambient') updateAmbientBoat(c, dt, t);
    const g = c.b.group;
    const w = (t * TAU * 0.3) + c.ph;
    g.visible = c.show > 0;
    g.position.set(c.x, WATER_Y + Math.sin(w) * 0.075 * amp, c.z);
    g.rotation.set(Math.sin(w * 0.83 + 1) * 0.022 * amp - clamp(c.speed, 0, 3) * 0.012, c.yaw, Math.sin(w + 1.3) * 0.03 * amp);
    // the numbered flag streams in the wind, the bell swings after a ring
    const wind = 0.35;
    c.b.parts.flag.rotation.y = Math.sin(t * 3.1 + c.ph) * 0.22 * wind * amp * 2 + Math.sin(t * 7.3 + c.ph) * 0.05 * amp;
    if (c.bellAmp > 0.001) {
      c.bellPh += dt * 9;
      c.bellAmp *= Math.exp(-dt * 1.6);
      c.b.parts.bell.rotation.z = Math.sin(c.bellPh) * c.bellAmp * amp;
    } else if (c.bellAmp !== 0) {
      c.bellAmp = 0;
      c.b.parts.bell.rotation.z = 0;
    }
  }

  // ------------------------------------------------------------------------------------------------ flags, vane, hoist, kiosk bell
  const flags = parts.harbourmaster.flags;
  const kiosk = { amp: 0, ph: 0, strikes: new Float64Array(6).fill(-1), n: 0, clock: 0 };
  function updateStatic(dt, t, env) {
    const wind = clamp(env ? env.wind : 0.4, 0, 1);
    for (let i = 0; i < flags.length; i++) {
      flags[i].rotation.y = (Math.sin(t * (2.4 + i * 0.37) + i * 1.9) * 0.3 + Math.sin(t * 6.1 + i) * 0.06) * (0.35 + wind) * amp;
    }
    const bunting = parts.bunting.spans;
    for (let i = 0; i < bunting.length; i++) {
      if (bunting[i].visible) bunting[i].rotation.x = Math.sin(t * 2.2 + i) * 0.05 * amp;
    }
    parts.warehouse.vane.rotation.y = Math.sin(t * 0.31) * 0.55 * amp + Math.sin(t * 0.83) * 0.12 * amp;
    parts.warehouse.hoist.hook.rotation.x = Math.sin(t * 0.9) * 0.09 * amp;
    parts.warehouse.hoist.wheel.rotation.z = -Math.sin(t * 0.9) * 0.4 * amp;

    kiosk.clock += dt;
    for (let i = 0; i < kiosk.n; i++) {
      const at = kiosk.strikes[i];
      if (at >= 0 && kiosk.clock >= at) {
        kiosk.strikes[i] = -1;
        kiosk.amp = 0.5;
        kiosk.ph = 0;
      }
    }
    if (kiosk.amp > 0.001) {
      kiosk.ph += dt * 6.4;
      kiosk.amp *= Math.exp(-dt * 1.2);
      const sw = kiosk.amp * Math.sin(kiosk.ph) * amp;
      parts.kiosk.bell.rotation.x = sw;
      parts.kiosk.clapper.rotation.x = -sw * 1.4;
    } else {
      parts.kiosk.bell.rotation.x = 0;
      parts.kiosk.clapper.rotation.x = 0;
    }
  }

  // ------------------------------------------------------------------------------------------------ gulls
  let flying = 0;
  const gulls = cast.gulls.map((e, i) => {
    const hx = e.home.x;
    const hz = e.home.z;
    const l = Math.hypot(hx, hz) || 1;
    return {
      e,
      p: e.parts,
      f: e.fly.parts,
      mode: 0, // 0 perched, 1 flying
      t0: 0,
      dur: 9,
      R: 3.6,
      H: 3.5,
      dir: i % 2 ? 1 : -1,
      ox: hx / l,
      oz: hz / l,
      cx: 0,
      cz: 0,
      a0: 0,
      next: 7 + i * 6.5 + rnd() * 6,
      cool: 0,
      look: rnd() * TAU,
      peckAt: -9,
      peckT: 2 + rnd() * 3,
      lx: hx,
      lz: hz,
      yawNow: e.yaw,
      bank: 0,
      lastT: 0,
    };
  });

  function takeOff(g, t, big = false) {
    if (reduced || g.mode !== 0) return false;
    g.mode = 1;
    g.t0 = t;
    g.dur = big ? 11 + rnd() * 3 : 8.5 + rnd() * 2.5;
    g.R = big ? 4.8 + rnd() * 1.4 : 3.2 + rnd() * 0.9;
    g.H = big ? 6 + rnd() * 3 : 3 + rnd() * 2;
    g.dir = rnd() < 0.5 ? 1 : -1;
    const hx = g.e.home.x;
    const hz = g.e.home.z;
    g.cx = hx + g.ox * g.R;
    g.cz = hz + g.oz * g.R;
    g.a0 = Math.atan2(-g.oz, -g.ox);
    g.lx = hx;
    g.lz = hz;
    g.bank = 0;
    flying += 1;
    g.e.group.visible = false;
    g.e.fly.group.visible = true;
    if (audio && night < 0.55) audio.play('gull');
    return true;
  }

  function updateGull(g, dt, t) {
    const grp = g.e.group;
    if (g.mode === 0) {
      // perched: turns its head, pecks now and then, puffs its wings now and then
      g.peckT -= dt;
      if (g.peckT <= 0) {
        g.peckT = 3 + rnd() * 5;
        g.peckAt = t;
      }
      const pu = (t - g.peckAt) / 0.5;
      const peck = pu >= 0 && pu < 1 ? Math.sin(pu * Math.PI) : 0;
      g.p.head.rotation.y = Math.sin(t * 0.6 + g.look) * 0.5 * amp + Math.sin(t * 1.9 + g.look * 2) * 0.1 * amp;
      g.p.head.rotation.x = peck * 0.45 * amp;
      g.p.wingL.rotation.z = Math.max(0, Math.sin(t * 0.37 + g.look * 3) - 0.92) * 3 * amp;
      g.p.wingR.rotation.z = -g.p.wingL.rotation.z;
      if (!reduced) {
        g.cool -= dt;
        const ddx = bossy.x - g.e.home.x;
        const ddz = bossy.z - g.e.home.z;
        if (g.cool <= 0 && ddx * ddx + ddz * ddz < 4 && flying < 3) {
          g.cool = 14;
          takeOff(g, t);
        } else if (t >= g.next && !cheering && flying < 2) {
          g.next = t + 25 + rnd() * 30;
          takeOff(g, t);
        } else if (t >= g.next) g.next = t + 4;
      }
      return;
    }
    // in the air
    const s = (t - g.t0) / g.dur;
    const fl = g.e.fly.group;
    if (s >= 1) {
      g.mode = 0;
      flying -= 1;
      fl.visible = false;
      grp.visible = true;
      g.cool = 6;
      return;
    }
    const phi = g.a0 + g.dir * TAU * s;
    const x = g.cx + Math.cos(phi) * g.R;
    const z = g.cz + Math.sin(phi) * g.R;
    const rise = Math.sin(Math.PI * s);
    const y = g.e.home.y + g.H * Math.pow(rise, 0.8);
    const vx = -g.dir * Math.sin(phi);
    const vz = g.dir * Math.cos(phi);
    let yaw = Math.atan2(vx, vz);
    const edge = Math.min(smooth(0, 0.07, s), 1 - smooth(0.92, 1, s)); // 0 on the post, 1 in the air
    yaw = wrap(g.e.yaw + wrap(yaw - g.e.yaw) * edge);
    fl.position.set(x, y, z);
    g.bank += (g.dir * 0.38 * edge - g.bank) * Math.min(1, dt * 4);
    const landing = smooth(0.84, 0.97, s);
    fl.rotation.set(-0.35 * landing + Math.sin(t * 1.3) * 0.03, yaw, g.bank * (1 - landing));
    const glide = 0.55 + 0.45 * Math.sin(t * 0.9 + g.look);
    const flap = Math.sin(t * 20 + g.look) * (0.5 + 0.35 * glide) * (1 - landing);
    const up = (20 + 36 * landing) * DEG;
    g.f.wingL.rotation.z = up + flap * 0.5;
    g.f.wingR.rotation.z = -(up + flap * 0.5);
  }

  // a delayed launch queue for the burst (so they do not all leave in one frame)
  const launches = [];

  // ------------------------------------------------------------------------------------------------ crabs
  const crabs = cast.crabs.map((e, i) => {
    const hx = e.home.x;
    const hz = e.home.z;
    const a = Math.atan2(hx, hz); // the outward direction
    return {
      e,
      p: e.parts,
      a,
      tx: Math.cos(a),
      tz: -Math.sin(a),
      restYaw: e.yaw,
      yaw: e.yaw,
      off: 0,
      dir: rnd() < 0.5 ? 1 : -1,
      mode: 0, // 0 rest, 1 turning to face the sea, 2 scuttling, 3 turning back
      timer: 2 + rnd() * 5 + i * 1.7,
      leg: rnd() * TAU,
      goal: 0,
      wave: rnd() * TAU,
      hy: e.home.y,
    };
  });
  function updateCrab(c, dt, t) {
    const g = c.e.group;
    let yawGoal = c.restYaw;
    let moving = 0;
    if (!reduced && !cheering) {
      if (c.mode === 0) {
        c.timer -= dt;
        if (c.timer <= 0) {
          c.mode = 1;
          c.timer = 0.45;
          // walk away from the edge of its own range
          c.goal = clamp(c.off + c.dir * (1 + rnd()), -1.4, 1.4);
          if (c.goal === c.off || Math.abs(c.goal) >= 1.39) c.dir = -c.dir;
          c.dir = c.goal > c.off ? 1 : -1;
        }
      } else if (c.mode === 1) {
        yawGoal = c.a;
        c.timer -= dt;
        if (c.timer <= 0) c.mode = 2;
      } else if (c.mode === 2) {
        yawGoal = c.a;
        const step = 0.5 * dt;
        const d = c.goal - c.off;
        if (Math.abs(d) <= step) {
          c.off = c.goal;
          c.mode = 3;
          c.timer = 0.4;
        } else {
          c.off += Math.sign(d) * step;
          moving = 1;
        }
      } else {
        c.timer -= dt;
        if (c.timer <= 0) {
          c.mode = 0;
          c.timer = 3 + rnd() * 5;
        }
      }
    } else if (cheering) {
      yawGoal = c.a;
    }
    c.yaw = wrap(c.yaw + wrap(yawGoal - c.yaw) * Math.min(1, dt * 7));
    g.rotation.y = c.yaw;
    g.position.set(c.e.home.x + c.tx * c.off, c.hy, c.e.home.z + c.tz * c.off);
    c.leg += dt * 24 * moving;
    const flap = Math.sin(c.leg) * 0.4 * moving;
    c.p.legL1.rotation.z = flap;
    c.p.legR1.rotation.z = flap;
    // claws: held up in front; a little click now and then; at the win they wave
    const wv = cheerT > 0 ? Math.min(1, cheerT * 2) : 0;
    const w = Math.sin(t * 13 + c.wave) * wv;
    c.p.clawL.rotation.z = wv * 0.9 + w * 0.25;
    c.p.clawR.rotation.z = -(wv * 0.9 + w * 0.25);
    c.p.clawL.rotation.x = -wv * 0.5 + Math.max(0, Math.sin(t * 0.9 + c.wave) - 0.97) * 6 * amp;
    c.p.clawR.rotation.x = -wv * 0.5 + Math.max(0, Math.sin(t * 0.9 + c.wave + 2) - 0.97) * 6 * amp;
    g.position.y = c.hy + (cheerT > 0 ? Math.abs(Math.sin(t * 9 + c.wave)) * 0.05 * wv : 0);
  }

  // ------------------------------------------------------------------------------------------------ cat
  const cat = cast.cat;
  if (cat.parts.earL && cat.parts.head) {
    // the ears are part of the head: they turn with it
    for (const k of ['earL', 'earR']) {
      const ear = cat.parts[k];
      cat.parts.head.add(ear);
      ear.position.sub(cat.parts.head.position);
      ear.userData.rest.position.copy(ear.position);
    }
  }
  const ct = { stretchT: 14 + rnd() * 10, stretchAt: -9, look: 0, earAt: -9, earT: 4 + rnd() * 4 };
  function updateCat(dt, t) {
    const p = cat.parts;
    p.tail.rotation.x = -0.1 + Math.sin(t * 1.15) * 0.12 * amp + (cheerT > 0 ? Math.sin(t * 9) * 0.25 : 0);
    p.tail.rotation.z = Math.sin(t * 0.7 + 1.3) * 0.15 * amp;
    ct.stretchT -= dt;
    if (ct.stretchT <= 0) {
      ct.stretchT = 20 + rnd() * 10;
      ct.stretchAt = t;
    }
    const su = (t - ct.stretchAt) / 2.2;
    const k = su >= 0 && su < 1 ? Math.sin(su * Math.PI) : 0;
    const breathe = Math.sin(t * 1.6) * 0.012 * amp;
    cat.group.scale.z = 1 + 0.12 * k * amp;
    cat.group.scale.y = 1 - 0.06 * k * amp + breathe;
    // the head follows Bossy within 12 m; it lifts a little to do so
    const dx = bossy.x - cat.group.position.x;
    const dz = bossy.z - cat.group.position.z;
    const near = dx * dx + dz * dz < 144 ? 1 : 0;
    const want = near ? clamp(wrap(Math.atan2(dx, dz) - cat.group.rotation.y), -0.9, 0.9) : 0;
    ct.look += (want - ct.look) * Math.min(1, dt * 3);
    p.head.rotation.y = ct.look * amp;
    p.head.rotation.x = -0.25 * near * amp + 0.35 * k * amp;
    ct.earT -= dt;
    if (ct.earT <= 0) {
      ct.earT = 3 + rnd() * 6;
      ct.earAt = t;
    }
    const eu = (t - ct.earAt) / 0.22;
    const flick = eu >= 0 && eu < 1 ? Math.sin(eu * Math.PI) : 0;
    p.earL.rotation.z = flick * 0.4 * amp;
    p.earR.rotation.z = 0;
  }

  // ------------------------------------------------------------------------------------------------ seals
  const seals = cast.seals.map((e, i) => {
    // the jaw is part of the head: it turns with it
    const head = e.parts.head;
    const jaw = e.parts.jaw;
    head.add(jaw);
    jaw.position.sub(head.position);
    jaw.userData.rest.position.copy(jaw.position);
    return {
      e,
      p: e.parts,
      up: 1,
      dive: 0, // 0 surfaced .. 1 under
      goal: 0,
      next: 18 + i * 9 + rnd() * 8,
      barkAt: -9,
      barkT: 6 + i * 3 + rnd() * 4,
      look: rnd() * TAU,
      homeY: e.home.y,
      yaw: e.yaw,
    };
  });
  function updateSeal(s, dt, t) {
    const g = s.e.group;
    if (!reduced) {
      if (s.goal === 0 && t >= s.next) {
        s.goal = 1;
        s.next = t + 6 + rnd() * 6;
        if (pools) {
          for (let k = 0; k < 7; k++) {
            pools.soft.spawn({
              x: s.e.home.x + (rnd() - 0.5) * 0.7, y: WATER_Y + 0.05, z: s.e.home.z + (rnd() - 0.5) * 0.7,
              vx: (rnd() - 0.5) * 0.9, vy: 0.9 + rnd() * 0.8, vz: (rnd() - 0.5) * 0.9,
              life: 0.7, size: 0.18, endSize: 0.05, color: SPLASH, gravity: 3.5, drag: 0.4,
            });
          }
        }
      } else if (s.goal === 1 && t >= s.next) {
        s.goal = 0;
        s.next = t + 16 + rnd() * 14;
      }
      s.barkT -= dt;
      if (s.barkT <= 0 && s.dive < 0.05) {
        s.barkT = 9 + rnd() * 8;
        s.barkAt = t;
      }
    }
    s.dive += (s.goal - s.dive) * Math.min(1, dt * 2.2);
    const sink = smooth(0, 1, s.dive);
    g.visible = sink < 0.985;
    g.position.y = s.homeY - sink * 0.7 + Math.sin(t * 0.8 + s.look) * 0.02 * amp;
    const bu = (t - s.barkAt) / 0.9;
    const bark = bu >= 0 && bu < 1 ? Math.sin(bu * Math.PI) : 0;
    const pulse = Math.max(0, Math.sin(bu * Math.PI * 3)); // two or three barks inside the 0.9 s
    s.p.head.rotation.x = -0.42 * bark;
    s.p.jaw.rotation.x = 0.6 * bark * pulse;
    s.p.head.rotation.y = Math.sin(t * 0.35 + s.look) * 0.7 * amp;
    s.p.flipperL.rotation.z = Math.sin(t * 1.1 + s.look) * 0.12 * amp + (cheerT > 0 ? 0.5 + Math.sin(t * 10) * 0.2 : 0);
    s.p.flipperR.rotation.z = -s.p.flipperL.rotation.z;
    g.rotation.y = s.yaw + Math.sin(t * 0.12 + s.look) * 0.25 * amp;
  }

  // ------------------------------------------------------------------------------------------------ sounds of the harbour
  let nextHorn = 16;
  let nextLap = 2;
  let nextCreak = 7;
  function updateSounds(t) {
    if (!audio) return;
    if (t >= nextHorn) {
      nextHorn = t + 40;
      audio.play('foghorn');
    }
    if (t >= nextLap) {
      nextLap = t + 1.8 + rnd() * 2.6;
      audio.play('lap');
    }
    if (t >= nextCreak) {
      nextCreak = t + 5 + rnd() * 8;
      audio.play('creak');
    }
  }

  // ------------------------------------------------------------------------------------------------ the update
  function update(dt, t, env) {
    night = env ? env.night : night;
    if (cheering) cheerT += dt;
    updateCrane(dt, t);
    for (let i = 0; i < boats.length; i++) updateBoat(boats[i], dt, t);
    updateStatic(dt, t, env);
    for (let i = 0; i < launches.length; i++) {
      const l = launches[i];
      if (l.at >= 0 && t >= l.at) {
        l.at = -1;
        takeOff(gulls[l.i], t, true);
      }
    }
    for (let i = 0; i < gulls.length; i++) updateGull(gulls[i], dt, t);
    for (let i = 0; i < crabs.length; i++) updateCrab(crabs[i], dt, t);
    updateCat(dt, t);
    for (let i = 0; i < seals.length; i++) updateSeal(seals[i], dt, t);
    updateSounds(t);
  }

  return {
    update,
    boats,
    gulls,
    crabs,
    seals,
    boat: (n) => boats[n - 1],
    // The finale: every gull on a post goes up in a wide ring, one after the other.
    burstGulls(t) {
      if (reduced) return;
      for (let i = 0; i < gulls.length; i++) {
        let l = launches[i];
        if (!l) l = launches[i] = { i, at: -1 };
        l.at = t + i * 0.13;
      }
    },
    // The win: crabs wave, the cat's tail goes, the seals wave a flipper.
    cheer(on) {
      cheering = !!on;
      cheerT = on ? 0.0001 : 0;
    },
    // Swing the boat's bell (the strength 0.5 is the Market bell's).
    ringBoat(c, strength = 0.55) {
      c.bellAmp = strength;
      c.bellPh = 0;
    },
    ringKiosk(strikes = 1, gap = 0.5) {
      kiosk.n = Math.min(strikes, kiosk.strikes.length);
      for (let i = 0; i < kiosk.n; i++) kiosk.strikes[i] = kiosk.clock + i * gap + 0.001;
    },
    // 0 .. 1: the golden crate's hoist (the demo drives it; the crane's lamp and swing carry on)
    setGoldLift(k) {
      cr.gold = k;
    },
    get flyingGulls() {
      return flying;
    },
  };
}
