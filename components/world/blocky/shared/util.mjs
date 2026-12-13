// Ported as written from the founder-approved look sample (look-samples commit 6362a5d, shared/util.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// Shared helpers for the look samples. No dependencies.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Integer hash -> [0, 1). Stable per coordinate; used for per-block variation.
export function hash3(x, y, z) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function hash2(x, y) {
  return hash3(x, y, 17);
}

// Smooth value noise in 2D, range [0, 1).
export function noise2(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi);
  const b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1);
  const d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function fbm2(x, y, octaves = 4) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise2(x * freq + i * 31.7, y * freq - i * 17.3);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

export class Emitter {
  constructor() {
    this.map = new Map();
  }
  on(type, fn) {
    let set = this.map.get(type);
    if (!set) {
      set = new Set();
      this.map.set(type, set);
    }
    set.add(fn);
    return () => set.delete(fn);
  }
  emit(type, payload) {
    const set = this.map.get(type);
    if (!set) return;
    for (const fn of [...set]) fn(payload);
  }
}

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export const ease = {
  linear: (t) => t,
  inCubic: (t) => t * t * t,
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outQuad: (t) => 1 - (1 - t) * (1 - t),
  inOutSine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
  outBack: (t) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
  outElastic: (t) => {
    if (t === 0 || t === 1) return t;
    return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
  },
};

// Minimal tween runner. Tweens numeric properties of plain objects.
export class Tweens {
  constructor() {
    this.items = [];
  }
  to(obj, props, opts = {}) {
    const item = {
      obj,
      props,
      from: null,
      duration: Math.max(1e-4, opts.duration ?? 0.3),
      ease: opts.ease ?? ease.outCubic,
      delay: opts.delay ?? 0,
      onUpdate: opts.onUpdate,
      onDone: opts.onDone,
      t: 0,
      dead: false,
    };
    this.items.push(item);
    return {
      cancel() {
        item.dead = true;
      },
    };
  }
  update(dt) {
    if (this.items.length === 0) return;
    for (const it of this.items) {
      if (it.dead) continue;
      if (it.delay > 0) {
        it.delay -= dt;
        if (it.delay > 0) continue;
      }
      if (!it.from) {
        it.from = {};
        for (const k of Object.keys(it.props)) it.from[k] = it.obj[k];
      }
      it.t += dt;
      const k = clamp(it.t / it.duration, 0, 1);
      const e = it.ease(k);
      for (const key of Object.keys(it.props)) {
        it.obj[key] = it.from[key] + (it.props[key] - it.from[key]) * e;
      }
      if (it.onUpdate) it.onUpdate(e);
      if (k >= 1) {
        it.dead = true;
        if (it.onDone) it.onDone();
      }
    }
    this.items = this.items.filter((it) => !it.dead);
  }
  clear() {
    this.items.length = 0;
  }
}

// Schedules callbacks on scene time (pauses with the scene, works with step()).
export class Timeline {
  constructor() {
    this.items = [];
    this.t = 0;
  }
  at(delay, fn) {
    const item = { time: this.t + delay, fn, dead: false };
    this.items.push(item);
    return { cancel: () => (item.dead = true) };
  }
  update(dt) {
    this.t += dt;
    if (this.items.length === 0) return;
    const due = [];
    for (const it of this.items) {
      if (!it.dead && it.time <= this.t) {
        it.dead = true;
        due.push(it);
      }
    }
    if (due.length) {
      this.items = this.items.filter((it) => !it.dead);
      due.sort((a, b) => a.time - b.time);
      for (const it of due) it.fn();
    }
  }
  clear() {
    this.items.length = 0;
  }
}
