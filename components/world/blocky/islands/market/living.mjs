// Ported as written from the founder-approved look sample (look-samples commit 3541bc7, blocky/islands/market/living.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// The living cast and the clock tower of Market Town, moved cheaply from one update(dt, t). No three.js in here: it only sets
// position, rotation and scale on the groups that cast.js, creatureKit.js and moveParts.js built, and allocates nothing per
// frame (all state is in plain records made once), so tools/market-demo-check.mjs can time it with stub objects.
//
//   shoppers   walk a short route (shopperRoutes.js), stop 2 to 5 s at each point and turn to face it; legs and arms swing,
//              a small bob; in the win moment they stop, turn to the Sorting Row and clap
//   donkey     ear flick, tail swish, a slow head dip to the trough every 8 to 14 s
//   cat        tail curl, a stretch every 20 to 30 s, its head follows Bossy
//   pigeons    head bobs and small hops; any pigeon within 2.5 m of Bossy takes off in an arc and lands back on its perch
//              3 to 5 s later; burst() sends all of them round in one circle
//   clock      the hands show the time of day and keep going (the second hand ticks); ringBell() swings the bell
//
// Under reduced motion every swing and every flight is 30 percent of its size and the shoppers walk at 30 percent speed.

import { mulberry32 } from '../../shared/util.mjs';
import { SHOPPER_ROUTES, CHEER_LOOK } from './shopperRoutes.mjs';

const TAU = Math.PI * 2;
const wrap = (a) => a - TAU * Math.floor((a + Math.PI) / TAU);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const TOWER_CENTRE = [0, -12];
const ROW_HOUSES_CENTRE = [11, -10];

export function createLiving({ cast, parts, bossy, reduced = false, clockSeconds = null, seed = 8128 }) {
  const rnd = mulberry32(seed);
  const amp = reduced ? 0.3 : 1;
  let cheering = false;
  let winTime = 0;

  // ---------------------------------------------------------------- shoppers
  const shoppers = cast.shoppers.map((e, i) => {
    const route = SHOPPER_ROUTES[i % SHOPPER_ROUTES.length];
    const pts = route.pts.map((p, k) => ({
      x: k === 0 ? e.home.x : p.x,
      z: k === 0 ? e.home.z : p.z,
      lx: p.look[0],
      lz: p.look[1],
    }));
    return {
      g: e.group,
      p: e.parts,
      pts,
      speed: route.speed,
      idx: 0,
      dir: 1,
      next: 0,
      walking: false,
      timer: 1.2 + rnd() * 3.6, // they do not all set off together
      gait: rnd() * TAU,
      mv: 0,
      yaw: e.group.rotation.y,
      yawGoal: e.group.rotation.y,
      clap: rnd() * TAU,
      cheer: 0,
    };
  });

  function updateShopper(s, dt, t) {
    const g = s.g;
    const p = s.p;
    if (!cheering) {
      if (s.walking) {
        const to = s.pts[s.next];
        const dx = to.x - g.position.x;
        const dz = to.z - g.position.z;
        const d = Math.sqrt(dx * dx + dz * dz);
        const step = s.speed * amp * dt;
        if (d <= step) {
          g.position.x = to.x;
          g.position.z = to.z;
          s.idx = s.next;
          s.walking = false;
          s.timer = 2 + rnd() * 3;
          s.yawGoal = Math.atan2(to.lx - to.x, to.lz - to.z);
        } else {
          g.position.x += (dx / d) * step;
          g.position.z += (dz / d) * step;
          s.yawGoal = Math.atan2(dx, dz);
          s.gait += step * 6.3;
        }
      } else {
        s.timer -= dt;
        if (s.timer <= 0 && s.pts.length > 1) {
          if (s.idx + s.dir >= s.pts.length || s.idx + s.dir < 0) s.dir = -s.dir;
          s.next = s.idx + s.dir;
          s.walking = true;
        }
      }
    }
    s.cheer += ((cheering ? 1 : 0) - s.cheer) * Math.min(1, dt * 6);
    s.mv += ((s.walking && !cheering ? 1 : 0) - s.mv) * Math.min(1, dt * 9);
    const turn = wrap(s.yawGoal - s.yaw);
    s.yaw = wrap(s.yaw + turn * Math.min(1, dt * (s.walking ? 9 : 5)));
    g.rotation.y = s.yaw;

    const sw = Math.sin(s.gait) * s.mv * amp;
    const clap = Math.sin(s.clap + t * 13) * s.cheer;
    p.legL.rotation.x = sw * 0.6;
    p.legR.rotation.x = -sw * 0.6;
    p.armL.rotation.x = -sw * 0.5 - s.cheer * 1.35;
    p.armR.rotation.x = sw * 0.5 - s.cheer * 1.35;
    p.armL.rotation.z = -s.cheer * (0.55 + 0.18 * clap * amp);
    p.armR.rotation.z = s.cheer * (0.55 + 0.18 * clap * amp);
    g.position.y = Math.abs(Math.sin(s.gait)) * 0.035 * s.mv * amp;
    // an idle shoulders-and-head sway keeps the ones who stop from looking frozen
    p.head.rotation.y = Math.sin(t * 0.7 + s.clap) * 0.12 * amp * (1 - s.mv);
  }

  // ---------------------------------------------------------------- donkey
  const donkey = cast.donkey;
  const dk = { earT: 2 + rnd() * 3, earAt: -1, dipT: 8 + rnd() * 6, dipAt: -1 };
  function updateDonkey(dt, t) {
    if (!donkey) return;
    const p = donkey.parts;
    // tail swish: a slow sweep with a quicker flick on top
    p.tail.rotation.z = Math.sin(t * 1.7) * 0.28 * amp + Math.sin(t * 5.3) * 0.08 * amp;
    p.tail.rotation.x = Math.sin(t * 1.1 + 1) * 0.12 * amp;
    // ear flick: one ear, 0.28 s, every 3 to 6 s; the other follows a beat later
    dk.earT -= dt;
    if (dk.earT <= 0) {
      dk.earT = 3 + rnd() * 3;
      dk.earAt = t;
      dk.earSide = rnd() < 0.5 ? 1 : -1;
    }
    const eu = (t - dk.earAt) / 0.28;
    const flick = eu >= 0 && eu < 1 ? Math.sin(eu * Math.PI) : 0;
    const eu2 = (t - dk.earAt - 0.12) / 0.28;
    const flick2 = eu2 >= 0 && eu2 < 1 ? Math.sin(eu2 * Math.PI) * 0.5 : 0;
    p.earL.rotation.z = (dk.earSide > 0 ? flick : flick2) * 0.45 * amp;
    p.earR.rotation.z = -(dk.earSide > 0 ? flick2 : flick) * 0.45 * amp;
    // head dip: 2.6 s down to the trough and back, every 8 to 14 s
    dk.dipT -= dt;
    if (dk.dipT <= 0) {
      dk.dipT = 8 + rnd() * 6;
      dk.dipAt = t;
    }
    const du = (t - dk.dipAt) / 2.6;
    const dip = du >= 0 && du < 1 ? Math.sin(du * Math.PI) ** 0.7 : 0;
    p.head.rotation.x = dip * 0.75 * amp + Math.sin(t * 0.8) * 0.02 * amp;
    // the leg nearest the cart shifts its weight now and then
    p.legBL.rotation.x = Math.sin(t * 0.45) * 0.03 * amp;
  }

  // ---------------------------------------------------------------- cat
  const cat = cast.cat;
  const ct = { stretchT: 20 + rnd() * 10, stretchAt: -1, look: 0 };
  function updateCat(dt, t) {
    if (!cat) return;
    const p = cat.parts;
    p.tail.rotation.x = -0.25 + Math.sin(t * 1.15) * 0.35 * amp;
    p.tail.rotation.z = Math.sin(t * 0.7 + 1.3) * 0.3 * amp;
    ct.stretchT -= dt;
    if (ct.stretchT <= 0) {
      ct.stretchT = 20 + rnd() * 10;
      ct.stretchAt = t;
    }
    const su = (t - ct.stretchAt) / 1.9;
    const k = su >= 0 && su < 1 ? Math.sin(su * Math.PI) : 0;
    cat.group.scale.z = 1 + 0.14 * k * amp;
    cat.group.scale.y = 1 - 0.08 * k * amp;
    // the head follows Bossy while he is within 12 m, otherwise it settles forward
    const dx = bossy.x - cat.group.position.x;
    const dz = bossy.z - cat.group.position.z;
    const near = dx * dx + dz * dz < 144 ? 1 : 0;
    const want = near ? clamp(wrap(Math.atan2(dx, dz) - cat.group.rotation.y), -0.9, 0.9) : 0;
    ct.look += (want - ct.look) * Math.min(1, dt * 4);
    p.head.rotation.y = ct.look * amp;
    p.head.rotation.x = 0.55 * k * amp + (near ? -0.05 : 0.04 * Math.sin(t * 0.6));
  }

  // ---------------------------------------------------------------- pigeons
  const pigeons = cast.pigeons.map((e, i) => {
    const kind = i < 4 ? 'tower' : i < 7 ? 'gable' : 'plaza';
    const c = kind === 'tower' ? TOWER_CENTRE : kind === 'gable' ? ROW_HOUSES_CENTRE : [0, 6];
    let ox = e.home.x - c[0];
    let oz = e.home.z - c[1];
    const len = Math.hypot(ox, oz);
    if (len < 0.5) {
      ox = 0;
      oz = 1;
    } else {
      ox /= len;
      oz /= len;
    }
    return {
      g: e.group,
      p: e.parts,
      hx: e.home.x,
      hy: e.home.y,
      hz: e.home.z,
      yaw: e.yaw ?? e.group.rotation.y,
      kind,
      outX: ox,
      outZ: oz,
      mode: 0, // 0 perched, 1 arc, 2 circle
      t0: 0,
      dur: 0,
      dx: ox,
      dz: oz,
      cool: 2 + rnd() * 3,
      peckT: 1 + rnd() * 3,
      peckAt: -1,
      hopT: 2 + rnd() * 5,
      hopAt: -1,
      lx: e.home.x,
      lz: e.home.z,
      flap: rnd() * TAU,
      fly: 0,
    };
  });

  function takeOff(b, mode, awayX, awayZ, t) {
    b.mode = mode;
    b.t0 = t;
    b.dur = mode === 2 ? 4.2 + rnd() * 0.6 : 3 + rnd() * 2;
    b.dx = awayX;
    b.dz = awayZ;
    b.cool = 5;
  }

  function updatePigeon(b, dt, t) {
    const g = b.g;
    const p = b.p;
    if (b.mode === 0) {
      b.cool -= dt;
      b.fly += (0 - b.fly) * Math.min(1, dt * 10);
      // frightened by Bossy
      if (b.cool <= 0) {
        const ddx = bossy.x - b.hx;
        const ddy = bossy.y - b.hy;
        const ddz = bossy.z - b.hz;
        if (ddx * ddx + ddy * ddy + ddz * ddz < 6.25) {
          let ax = -ddx;
          let az = -ddz;
          const l = Math.sqrt(ax * ax + az * az);
          if (l < 0.2) {
            ax = b.outX;
            az = b.outZ;
          } else {
            ax /= l;
            az /= l;
          }
          takeOff(b, 1, ax, az, t);
        }
      }
      // head bob always; pecks and hops on the ground only
      b.peckT -= dt;
      if (b.peckT <= 0) {
        b.peckT = b.kind === 'plaza' ? 1.4 + rnd() * 2.6 : 3 + rnd() * 4;
        b.peckAt = t;
      }
      const pu = (t - b.peckAt) / 0.36;
      const peck = pu >= 0 && pu < 1 ? Math.sin(pu * Math.PI) : 0;
      p.head.rotation.x = peck * (b.kind === 'plaza' ? 0.8 : 0.35) * amp;
      p.head.position.z = 0.075 + Math.sin(t * 5.2 + b.flap) * 0.012 * amp + peck * 0.02 * amp;
      p.head.rotation.y = Math.sin(t * 0.9 + b.flap) * 0.35 * amp;
      b.hopT -= dt;
      if (b.hopT <= 0) {
        b.hopT = 3 + rnd() * 4;
        b.hopAt = t;
      }
      const hu = (t - b.hopAt) / 0.26;
      g.position.y = b.hy + (hu >= 0 && hu < 1 ? Math.sin(hu * Math.PI) * 0.08 * amp : 0);
      p.wingL.rotation.z = 0;
      p.wingR.rotation.z = 0;
      return;
    }
    // in the air: position along the arc or the circle, wings beating, head level
    const s = (t - b.t0) / b.dur;
    if (s >= 1) {
      b.mode = 0;
      g.position.set(b.hx, b.hy, b.hz);
      g.rotation.y = b.yaw;
      g.rotation.x = 0;
      p.wingL.rotation.z = 0;
      p.wingR.rotation.z = 0;
      p.head.rotation.x = 0;
      b.cool = 3 + rnd() * 3;
      return;
    }
    const R = (b.mode === 2 ? 3.4 : 3.2) * amp;
    const H = (b.mode === 2 ? 3.4 : 2.6) * amp;
    const rise = Math.sin(Math.PI * s);
    let x;
    let z;
    if (b.mode === 1) {
      const px = -b.dz;
      const pz = b.dx;
      const a = R * rise;
      const side = 0.35 * R * Math.sin(TAU * s);
      x = b.hx + b.dx * a + px * side;
      z = b.hz + b.dz * a + pz * side;
    } else {
      // one full circle whose edge passes through the perch: it starts and ends at home
      const a0 = Math.atan2(-b.dz, -b.dx);
      const ang = a0 + TAU * s;
      x = b.hx + b.dx * R + Math.cos(ang) * R;
      z = b.hz + b.dz * R + Math.sin(ang) * R;
    }
    const mx = x - b.lx;
    const mz = z - b.lz;
    if (mx * mx + mz * mz > 1e-8) g.rotation.y = Math.atan2(mx, mz);
    b.lx = x;
    b.lz = z;
    g.position.set(x, b.hy + H * rise + 0.15 * amp * Math.sin(t * 9 + b.flap), z);
    const flap = 0.85 + Math.sin(t * 34 + b.flap) * 0.6;
    p.wingL.rotation.z = flap * Math.min(1, rise * 6);
    p.wingR.rotation.z = -flap * Math.min(1, rise * 6);
    p.head.rotation.x = 0;
  }

  // ---------------------------------------------------------------- clock and bell
  const startSeconds = clockSeconds ?? (() => {
    const d = new Date();
    return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds() + d.getMilliseconds() / 1000;
  })();
  const bell = { amp: 0, phase: 0, strikes: new Float64Array(8).fill(-1), n: 0, clock: 0 };
  function updateClock(dt, t) {
    const sec = startSeconds + t;
    const c = parts.clock;
    c.minute.rotation.z = -((sec / 60) % 60) / 60 * TAU;
    c.hour.rotation.z = -((sec / 3600) % 12) / 12 * TAU;
    // the second hand ticks: it jumps a sixth of a minute per second and settles in 0.12 s
    const whole = Math.floor(sec % 60);
    const frac = sec - Math.floor(sec);
    const k = Math.min(1, frac / 0.12);
    const settle = reduced ? 1 : 1 - (1 - k) * (1 - k) * (1 - k) + Math.sin(k * Math.PI) * 0.08;
    c.second.rotation.z = -((whole - 1 + settle) / 60) * TAU;

    bell.clock += dt;
    for (let i = 0; i < bell.n; i++) {
      const at = bell.strikes[i];
      if (at >= 0 && bell.clock >= at) {
        bell.strikes[i] = -1;
        bell.amp = 0.5;
        bell.phase = 0;
      }
    }
    bell.phase += dt * 6.4;
    bell.amp *= Math.exp(-dt * 1.15);
    const sw = bell.amp * Math.sin(bell.phase) * amp;
    parts.bell.root.rotation.x = sw;
    parts.bell.clapper.rotation.x = -sw * 1.5 + bell.amp * Math.sin(bell.phase - 0.9) * 0.35 * amp;
  }

  function update(dt, t) {
    for (let i = 0; i < shoppers.length; i++) updateShopper(shoppers[i], dt, t);
    updateDonkey(dt, t);
    updateCat(dt, t);
    for (let i = 0; i < pigeons.length; i++) updatePigeon(pigeons[i], dt, t);
    updateClock(dt, t);
    if (cheering) winTime += dt;
  }

  return {
    update,
    shoppers,
    pigeons,
    // Swing the bell `strikes` times, `gap` seconds apart, starting now.
    ringBell(strikes = 3, gap = 0.95) {
      bell.n = Math.min(strikes, bell.strikes.length);
      for (let i = 0; i < bell.n; i++) bell.strikes[i] = bell.clock + i * gap + 0.001;
    },
    // The win moment: shoppers stop, face the Sorting Row and clap; false lets them walk again.
    cheer(on) {
      cheering = !!on;
      winTime = 0;
      for (const s of shoppers) {
        if (cheering) {
          s.walking = false;
          s.yawGoal = Math.atan2(CHEER_LOOK[0] - s.g.position.x, CHEER_LOOK[1] - s.g.position.z);
        } else {
          s.timer = 0.5 + rnd() * 2;
          s.yawGoal = s.yaw;
        }
      }
    },
    // Every pigeon takes off and circles once. Under reduced motion the circle is 30 percent of its size.
    burst(t) {
      for (const b of pigeons) if (b.mode === 0) takeOff(b, 2, b.outX, b.outZ, t);
    },
  };
}
