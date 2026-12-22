// The shared 3D parts of the Basics tutorial (Workbench in the barn). One kit per stage, one scope per step.
//
//   const kit = createKit({ materials, tweens, reduced: () => bool, pools });   // the stage does this once
//   const k = kit.scope(group);                                                // the stage hands a step its scope as ctx.kit
//   const hen = k.hen({ x: -2, z: 0 });  await k.drop(hen.root);                // a part, then a motion
//
// Rules for every part: it is a { root, ...handles } object; root is a THREE.Group that stands on y = 0 (the bench
// top) and faces +z (the player). Units are metres of the approved scene (a tile is 0.8 high, a crate 2.5 wide).
// Every motion returns a Promise that resolves true when it ends (false when the step is freed first) and jumps to
// its end state at once while env.reduced() is true. Nothing here keeps state outside its scope: scope.dispose()
// frees every geometry, material and texture the scope made and cancels its motions.
import * as THREE from 'three';
import { GeoBuilder } from '../blocky/voxels.mjs';
import { ease, mulberry32 } from '../blocky/shared/util.mjs';
import { srgb } from '../blocky/shared/fx.mjs';

const SRGB = THREE.SRGBColorSpace;
export const INK = '#2B1D14';
export const CREAM = '#FAF4E6';
export const YELLOW = '#FFD27A';
export const SIGN = '#8A5A3E';
export const HOT = '#FFB43A';
/** The colours of the code tiles: type, name, put in (=), value, end (;). */
export const KIND = {
  type: { hex: 0x5b7fb0, fg: CREAM },
  name: { hex: 0xf3c25d, fg: INK },
  eq: { hex: 0xc9503c, fg: CREAM },
  value: { hex: 0x78b052, fg: INK },
  end: { hex: 0xe6d6b4, fg: INK },
};
const hexCss = (hex) => `#${hex.toString(16).padStart(6, '0')}`;
const lin1 = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
const PPM = 340; // texture pixels per metre: sharp at 1440 px
const TILE_H = 0.8;
const TILE_D = 0.44;
export const tileWidth = (text) => 0.64 + 0.22 * String(text).length;

const bounceOut = (t) => {
  const n = 7.5625;
  const d = 2.75;
  if (t < 1 / d) return n * t * t;
  if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
  if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
  return n * (t -= 2.625 / d) * t + 0.984375;
};
/** Easing curves for the motions (the shared ones plus bounceOut and inQuad). */
export const EASE = { ...ease, bounceOut, inQuad: (t) => t * t, outSine: (t) => Math.sin((t * Math.PI) / 2) };

export function createKit(env) {
  const M = env.materials.block;
  const rnd = mulberry32(0xbe4c4);
  const reduced = () => (typeof env.reduced === 'function' ? env.reduced() : !!env.reduced);
  const shared = []; // textures and materials that live as long as the kit
  const scopes = new Set();

  // A linear colour from a hex with a little per-piece variation (the approved look: plain colours, slight variation).
  const col = (hex, j = 0.03) => {
    const f = 1 + (rnd() - 0.5) * 2 * j;
    return [lin1(((hex >> 16) & 255) / 255) * f, lin1(((hex >> 8) & 255) / 255) * f, lin1((hex & 255) / 255) * f];
  };
  const radial = (stops) => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const g = cv.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [p, c] of stops) gr.addColorStop(p, c);
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = SRGB;
    shared.push(t);
    return t;
  };
  let blobTex = null;
  let haloTex = null;
  const getBlobTex = () => (blobTex ||= radial([[0, 'rgba(20,10,4,0.55)'], [0.6, 'rgba(20,10,4,0.28)'], [1, 'rgba(20,10,4,0)']]));
  const getHaloTex = () => (haloTex ||= radial([[0, 'rgba(255,214,120,0.95)'], [0.45, 'rgba(255,190,80,0.55)'], [1, 'rgba(255,170,60,0)']]));

  function scope(parent) {
    const own = { geos: [], mats: [], texs: [], pending: new Set(), halos: [], arrows: [] };
    let dead = false;
    const S = { group: parent, THREE, col, M, rnd, EASE, KIND, INK, CREAM, YELLOW, SIGN, tileWidth };
    scopes.add(own);

    // ------------------------------------------------------------------ plumbing
    const track = (m) => {
      if (m.geometry) own.geos.push(m.geometry);
      return m;
    };
    /** A mesh built from a GeoBuilder callback: fn(b) calls b.box(x0, y0, z0, x1, y1, z1, colour, opts). */
    const mk = (fn, mat = M, cast = true) => {
      const b = new GeoBuilder();
      fn(b);
      const m = track(new THREE.Mesh(b.build(), mat));
      m.castShadow = cast;
      m.receiveShadow = true;
      return m;
    };
    const grp = (name = '', into = parent) => {
      const g = new THREE.Group();
      g.name = name;
      if (into) into.add(g);
      return g;
    };
    const place = (g, o = {}) => {
      g.position.set(o.x ?? 0, o.y ?? 0, o.z ?? 0);
      if (o.ry) g.rotation.y = o.ry;
      if (o.s) g.scale.setScalar(o.s);
      return g;
    };
    const mount = (g, o = {}) => {
      place(g, o);
      (o.parent || parent).add(g);
      return g;
    };
    /** A coloured block that stands on y (default 0): box(w, h, d, colour, { x, y, z, parent }). */
    const box = (w, h, d, colour, o = {}) => {
      const hex = typeof colour === 'number' ? col(colour, 0.03) : colour;
      const m = mk((b) => b.box(-w / 2, 0, -d / 2, w / 2, h, d / 2, hex, o.emissive ? { emissive: o.emissive } : {}));
      return mount(m, o);
    };

    // ------------------------------------------------------------------ motions
    const done = (item, ok) => {
      own.pending.delete(item);
      item.resolve(ok);
    };
    /** Tweens numeric props of any object. Promise<boolean>. Jumps to the end when reduced. */
    const tween = (target, props, o = {}) =>
      new Promise((resolve) => {
        if (dead) return resolve(false);
        if (reduced()) {
          Object.assign(target, props);
          if (o.onUpdate) o.onUpdate(1);
          return resolve(true);
        }
        const item = { resolve, cancel: null };
        own.pending.add(item);
        item.cancel = env.tweens.to(target, props, {
          duration: o.duration ?? 0.4,
          ease: o.ease ?? ease.outCubic,
          delay: o.delay ?? 0,
          onUpdate: o.onUpdate,
          onDone: () => done(item, true),
        }).cancel;
      });
    /** Runs fn(e) for e from 0 to 1 over duration (eased). Reduced: fn(1) once. */
    const run = (duration, fn, o = {}) => {
      const p = { t: 0 };
      return tween(p, { t: 1 }, { duration, ease: o.ease ?? ease.linear, delay: o.delay, onUpdate: (e) => fn(e) }).then((ok) => {
        if (ok && !reduced()) fn(1);
        return ok;
      });
    };
    const wait = (seconds) => (reduced() ? Promise.resolve(true) : tween({ t: 0 }, { t: 1 }, { duration: Math.max(0.001, seconds), ease: ease.linear }));
    /** Moves root.position to { x, y, z } (any subset). */
    const slide = (obj, to, o = {}) => tween(obj.position, to, { duration: 0.6, ease: ease.inOutCubic, ...o });
    /** Turns root.rotation to { x, y, z }. Default easing overshoots a little: a swing. */
    const swing = (obj, to, o = {}) => tween(obj.rotation, to, { duration: 0.7, ease: ease.outBack, ...o });
    const scaleTo = (obj, to, o = {}) => tween(obj.scale, typeof to === 'number' ? { x: to, y: to, z: to } : to, { duration: 0.3, ease: ease.outBack, ...o });
    /** A little dust puff (soft particles) where something lands. */
    const puff = (x, y, z, n = 5) => {
      if (!env.pools || reduced()) return;
      const w = new THREE.Vector3(x, y, z);
      parent.localToWorld(w);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + rnd();
        env.pools.soft.spawn({ x: w.x, y: w.y + 0.05, z: w.z, vx: Math.cos(a) * 0.9, vy: 0.5 + rnd() * 0.5, vz: Math.sin(a) * 0.9, life: 0.5, size: 0.22, endSize: 0.02, color: srgb(0xe6c99a, 1), drag: 2 });
      }
    };
    /** Squash on the spot: a quick flatten and spring back (landing, a click, a laid egg). */
    const squash = async (obj, amount = 0.2, d = 0.28) => {
      const y0 = obj.scale.y;
      const x0 = obj.scale.x;
      const z0 = obj.scale.z;
      if (reduced()) return true;
      await tween(obj.scale, { y: y0 * (1 - amount), x: x0 * (1 + amount * 0.6), z: z0 * (1 + amount * 0.6) }, { duration: d * 0.35, ease: ease.outQuad });
      return tween(obj.scale, { y: y0, x: x0, z: z0 }, { duration: d * 0.65, ease: ease.outElastic });
    };
    /** Falls in from `from` metres above its place with weight: a bounce, a puff, a squash. delay in seconds. */
    const drop = async (obj, o = {}) => {
      const y1 = obj.position.y;
      if (reduced()) {
        obj.visible = true;
        return true;
      }
      obj.visible = false;
      obj.position.y = y1 + (o.from ?? 4);
      if (o.delay) await wait(o.delay);
      if (dead) return false;
      obj.visible = true;
      await tween(obj.position, { y: y1 }, { duration: o.duration ?? 0.7, ease: bounceOut });
      if (dead) return false;
      if (o.puff !== false) puff(obj.position.x, y1, obj.position.z, 4);
      return squash(obj, o.squash ?? 0.12, 0.25);
    };
    /** Hops to { x, z } (and y when given) along an arc of height h. */
    const hop = (obj, to, o = {}) => {
      const x0 = obj.position.x;
      const y0 = obj.position.y;
      const z0 = obj.position.z;
      const x1 = to.x ?? x0;
      const y1 = to.y ?? y0;
      const z1 = to.z ?? z0;
      const h = o.h ?? 0.9;
      return run(o.duration ?? 0.55, (e) => {
        obj.position.set(x0 + (x1 - x0) * e, y0 + (y1 - y0) * e + Math.sin(e * Math.PI) * h, z0 + (z1 - z0) * e);
      }, { ease: ease.inOutSine }).then((ok) => {
        if (ok && o.land !== false) {
          puff(x1, y1, z1, 3);
          return squash(obj, 0.1, 0.2);
        }
        return ok;
      });
    };
    /** Rolls along the bench to { x, z }, turning about the axis across the way it goes. */
    const roll = (obj, to, o = {}) => {
      const x0 = obj.position.x;
      const z0 = obj.position.z;
      const x1 = to.x ?? x0;
      const z1 = to.z ?? z0;
      const r0 = obj.rotation.clone();
      const len = Math.hypot(x1 - x0, z1 - z0);
      const turns = len / (o.radius ?? 0.25);
      const ax = z1 - z0;
      const az = -(x1 - x0);
      return run(o.duration ?? 0.6, (e) => {
        obj.position.x = x0 + (x1 - x0) * e;
        obj.position.z = z0 + (z1 - z0) * e;
        obj.rotation.x = r0.x + (len ? (ax / len) * turns * e : 0);
        obj.rotation.z = r0.z + (len ? (az / len) * turns * e : 0);
      }, { ease: ease.inOutSine });
    };
    /** Shakes left and right and settles: a happy wobble (a right answer) or a no (a wrong one: o.amp bigger, o.axis 'z'). */
    const shake = (obj, o = {}) => {
      const axis = o.axis ?? 'z';
      const base = obj.rotation[axis];
      const amp = o.amp ?? 0.14;
      if (reduced()) return Promise.resolve(true);
      return run(o.duration ?? 0.45, (e) => {
        obj.rotation[axis] = base + Math.sin(e * Math.PI * (o.waves ?? 5)) * amp * (1 - e);
      }).then((ok) => {
        obj.rotation[axis] = base;
        return ok;
      });
    };
    /** A pulse of light: a halo under (x, z) fades in and out while the thing grows a little. */
    const glow = async (obj, o = {}) => {
      if (reduced()) return true;
      const h = S.halo(obj.position.x, obj.position.z, o.w ?? 2.6, o.d ?? 2, { y: 0.02, pulse: false, parent: obj.parent });
      h.material.opacity = 0;
      const s0 = obj.scale.x;
      await run(o.duration ?? 0.6, (e) => {
        h.material.opacity = Math.sin(e * Math.PI) * 0.9;
        obj.scale.setScalar(s0 * (1 + Math.sin(e * Math.PI) * 0.08));
      });
      obj.scale.setScalar(s0);
      h.removeFromParent();
      return true;
    };

    // ------------------------------------------------------------------ painted labels (the text is a canvas on a flat face)
    const makeTex = (w, h, draw) => {
      const cv = document.createElement('canvas');
      cv.width = Math.max(8, w);
      cv.height = Math.max(8, h);
      draw(cv.getContext('2d'), cv.width, cv.height);
      const t = new THREE.CanvasTexture(cv);
      t.colorSpace = SRGB;
      t.anisotropy = 8;
      own.texs.push(t);
      return t;
    };
    const roundRect = (g, x, y, w, h, r) => {
      g.beginPath();
      g.moveTo(x + r, y);
      g.arcTo(x + w, y, x + w, y + h, r);
      g.arcTo(x + w, y + h, x, y + h, r);
      g.arcTo(x, y + h, x, y, r);
      g.arcTo(x, y, x + w, y, r);
      g.closePath();
    };
    const paint = (g, w, h, text, hm, o) => {
      g.clearRect(0, 0, w, h);
      g.fillStyle = o.bg || CREAM;
      g.fillRect(0, 0, w, h);
      if (o.border !== false) {
        g.strokeStyle = o.border || INK;
        g.lineWidth = 10;
        roundRect(g, 5, 5, w - 10, h - 10, 18);
        g.stroke();
      }
      if (o.ring) {
        g.strokeStyle = o.ring;
        g.lineWidth = 30;
        g.strokeRect(25, 25, w - 50, h - 50);
      }
      g.strokeStyle = 'rgba(255,255,255,0.28)';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(22, 20);
      g.lineTo(w - 22, 20);
      g.stroke();
      if (o.draw) o.draw(g, w, h);
      if (text !== null && text !== undefined && text !== '') {
        const px = (o.size || hm * 0.5) * PPM;
        g.font = `700 ${px}px ${o.mono ? '"JetBrains Mono", ui-monospace, monospace' : 'Fredoka, sans-serif'}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = o.fg || INK;
        g.fillText(String(text), w / 2, h / 2 + px * 0.04);
      }
    };
    /** A painted label: { mesh (a plane facing +z), set(text, extra), setOptions(o) }. opts: bg, fg, border, mono, size (m), ring, draw. */
    const label = (text, wm, hm, o = {}) => {
      const pw = Math.round(wm * PPM);
      const ph = Math.round(hm * PPM);
      let cur = { ...o };
      const tex = makeTex(pw, ph, (g, w, h) => paint(g, w, h, text, hm, cur));
      const mat = new THREE.MeshLambertMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.34 });
      own.mats.push(mat);
      const mesh = track(new THREE.Mesh(new THREE.PlaneGeometry(wm, hm), mat));
      mesh.receiveShadow = true;
      return {
        mesh,
        w: wm,
        h: hm,
        set(t, extra) {
          if (extra) cur = { ...cur, ...extra };
          paint(tex.image.getContext('2d'), pw, ph, t, hm, cur);
          tex.needsUpdate = true;
        },
      };
    };
    /** A thin wooden plate with a painted face: value plates, tags, letters. { root, face, set(text, extra), w, h }. */
    const plate = (text, w, h, o = {}) => {
      const g = grp('plate');
      const body = o.bodyHex ?? 0x4a3323;
      g.add(mk((b) => b.box(-w / 2, 0, -0.04, w / 2, h, 0.04, col(body, 0.02)), M, false));
      const l = label(text, w - 0.06, h - 0.06, o);
      l.mesh.position.set(0, h / 2, 0.045);
      g.add(l.mesh);
      return mount2(o, { root: g, face: l.mesh, label: l, w, h, set: l.set });
    };
    const mount2 = (o, part) => {
      place(part.root, o);
      (o.parent || parent).add(part.root);
      return part;
    };
    /** The yellow hanging tag (the approved "tag" look). { root, label, set }. With o.string the tag hangs from a string above (swing it with k.swing). */
    const tag = (text, o = {}) => {
      const w = o.w ?? 1.3;
      const h = o.h ?? 0.56;
      const g = grp('tag');
      const l = label(text, w, h, { bg: YELLOW, size: h * 0.54, mono: o.mono, fg: INK });
      l.mesh.position.set(0, -h / 2 - (o.string ?? 0), 0);
      g.add(l.mesh);
      if (o.string) g.add(mk((b) => b.box(-0.025, -o.string, -0.02, 0.025, 0, 0.02, col(0xb89a6a, 0.02)), M, false));
      return mount2(o, { root: g, label: l, set: l.set, w, h });
    };
    /** A code tile (one word of Java as a coloured wooden block) that stands on a rail. kind: type | name | eq | value | end. { root, w, text, setHot(on) }. */
    const tile = (text, kind, o = {}) => {
      const k = KIND[kind];
      const w = tileWidth(text);
      const g = grp(`tile:${text}`);
      let hot = !!o.hot;
      let body = null;
      const buildBody = () => {
        body?.removeFromParent();
        const e = hot ? { emissive: 0.32 } : {};
        body = mk((b) => {
          b.box(-w / 2, 0, -TILE_D / 2, w / 2, TILE_H, TILE_D / 2, col(k.hex, 0.01), e);
          b.box(-w / 2 + 0.06, TILE_H, -TILE_D / 2 + 0.06, w / 2 - 0.06, TILE_H + 0.05, TILE_D / 2 - 0.06, col(k.hex, 0.01), e);
        });
        g.add(body);
      };
      buildBody();
      const l = label(text, w, TILE_H, { bg: hexCss(k.hex), fg: k.fg, mono: true, size: 0.5, ring: hot ? YELLOW : null });
      l.mesh.scale.set((w - 0.02) / w, (TILE_H - 0.02) / TILE_H, 1);
      l.mesh.position.set(0, TILE_H / 2, TILE_D / 2 + 0.004);
      g.add(l.mesh);
      return mount2(o, {
        root: g, w, text, label: l, h: TILE_H,
        setHot(on) {
          if (on === hot) return;
          hot = on;
          buildBody();
          l.set(text, { ring: on ? YELLOW : null });
        },
      });
    };
    /** Places tiles side by side from x0: returns [{ c: centre x, w }] */
    const layout = (texts, x0) => {
      let x = x0;
      return texts.map((t) => {
        const w = tileWidth(t);
        const c = x + w / 2;
        x += w + 0.14;
        return { c, w };
      });
    };
    /** A rail (a groove in a beam) from x0 to x1 at z: tiles stand on it at y = rail.top. { root, top }. */
    const rail = (x0, x1, z, o = {}) => {
      const g = grp('rail');
      g.add(mk((b) => {
        b.box(x0 - 0.2, 0, z - 0.52, x1 + 0.2, 0.22, z + 0.52, col(0x6b4a2f, 0.02));
        b.box(x0 - 0.2, 0.22, z + 0.36, x1 + 0.2, 0.36, z + 0.52, col(0x8a6038, 0.02));
        b.box(x0 - 0.2, 0.22, z - 0.52, x1 + 0.2, 0.36, z - 0.36, col(0x8a6038, 0.02));
        b.box(x0 - 0.2, 0.22, z - 0.36, x1 + 0.2, 0.24, z + 0.36, col(0x3a2618, 0.02));
        b.box(x0 - 0.4, 0, z - 0.52, x0 - 0.2, 0.5, z + 0.52, col(0x4a3323, 0.02));
        b.box(x1 + 0.2, 0, z - 0.52, x1 + 0.4, 0.5, z + 0.52, col(0x4a3323, 0.02));
      }));
      g.add(S.blob((x0 + x1) / 2, z + 0.1, x1 - x0 + 1.4, 1.9, 0.5, { parent: null }));
      return mount2(o, { root: g, top: 0.24 });
    };
    /** Empty hollows on a rail row, one per width in ws starting at x0 (the next one, index `hot`, glows). */
    const slots = (cs, z, hot = -1, o = {}) => {
      const g = grp('slots');
      g.add(mk((b) => {
        cs.forEach((s, i) => {
          const x0 = s.c - s.w / 2 + 0.03;
          const x1 = s.c + s.w / 2 - 0.03;
          const on = i === hot;
          const c = on ? col(0xffd27a, 0) : col(0x9a7650, 0.02);
          const e = on ? { emissive: 0.6 } : {};
          const t = on ? 0.09 : 0.07;
          b.box(x0, 0.24, z - 0.34, x1, 0.29, z - 0.34 + t, c, e);
          b.box(x0, 0.24, z + 0.3, x1, 0.29, z + 0.3 + t, c, e);
          b.box(x0, 0.24, z - 0.34, x0 + t, 0.29, z + 0.35, c, e);
          b.box(x1 - t, 0.24, z - 0.34, x1, 0.29, z + 0.35, c, e);
        });
      }, M, false));
      return mount2(o, { root: g });
    };

    // ------------------------------------------------------------------ signs and boards
    /** A wooden sign on a post: sign(text, w, h, { bg, fg, mono, post: 1.4, draw }). { root, board, label, set }. The board's face is at y = post. */
    const sign = (text, w, h, o = {}) => {
      const g = grp('sign');
      const post = o.post ?? 0;
      if (post > 0) g.add(mk((b) => b.box(-0.1, 0, -0.08, 0.1, post, 0.08, col(0x4a3323, 0.02))));
      const l = label(text, w, h, { bg: o.bg || CREAM, fg: o.fg, mono: o.mono, size: o.size ?? h * 0.46, draw: o.draw, ring: o.ring });
      const frame = mk((b) => b.box(-w / 2 - 0.05, 0, -0.07, w / 2 + 0.05, h + 0.1, 0.03, col(0x4a3323, 0.02)));
      const board = grp('face', g);
      board.position.set(0, post, 0);
      frame.position.y = -0.05;
      board.add(frame);
      l.mesh.position.set(0, h / 2, 0.04);
      board.add(l.mesh);
      if (o.blob !== false) g.add(S.blob(0, 0.2, w + 0.3, 1.0, 0.6, { parent: null }));
      return mount2(o, { root: g, board, label: l, set: l.set, w, h });
    };
    /** A board that flips: a number or a word (true / false). { root, face, value, flip(text) -> Promise, set(text) }. */
    const flipBoard = (text, o = {}) => {
      const w = o.w ?? 1.4;
      const h = o.h ?? 0.95;
      const g = grp('flipBoard');
      const post = o.post ?? 0;
      if (post > 0) {
        for (const sx of [-1, 1]) g.add(mk((b) => b.box(sx * (w / 2 - 0.05) - 0.07, 0, -0.1, sx * (w / 2 - 0.05) + 0.07, post, 0.04, col(0x4a3323, 0.02))));
      }
      const hinge = grp('hinge', g);
      hinge.position.set(0, post + h, 0);
      const inner = grp('inner', hinge);
      inner.position.set(0, -h, 0);
      inner.add(mk((b) => b.box(-w / 2 - 0.05, -0.05, -0.07, w / 2 + 0.05, h + 0.05, 0.03, col(0x4a3323, 0.02))));
      const l = label(text, w, h, { bg: o.bg || CREAM, mono: o.mono ?? true, size: o.size ?? h * 0.6, fg: o.fg });
      l.mesh.position.set(0, h / 2, 0.04);
      inner.add(l.mesh);
      const part = {
        root: g, face: inner, label: l, value: String(text), w, h,
        set(t) {
          part.value = String(t);
          l.set(t);
        },
        async flip(t) {
          if (reduced()) {
            part.set(t);
            return true;
          }
          await tween(hinge.rotation, { x: -Math.PI / 2 }, { duration: 0.16, ease: ease.inQuad });
          part.set(t);
          hinge.rotation.x = Math.PI / 2;
          return tween(hinge.rotation, { x: 0 }, { duration: 0.34, ease: ease.outBack });
        },
      };
      return mount2(o, part);
    };
    /** A board that hangs on two chains from above: { root, board (group at the board's centre), label, set }. */
    const hangingBoard = (text, w, h, o = {}) => {
      const g = grp('hangingBoard');
      const drop0 = o.chain ?? 1.6;
      const board = grp('board', g);
      board.position.set(0, drop0, 0);
      board.add(mk((b) => b.box(-w / 2, 0, -0.1, w / 2, h, 0.1, col(0x8a5a3e, 0.02))));
      board.add(mk((b) => b.box(-w / 2 + 0.1, 0.1, 0.1, w / 2 - 0.1, h - 0.1, 0.13, col(0x6b4528, 0.02))));
      const l = label(text, w - 0.3, h - 0.3, { bg: CREAM, size: (h - 0.3) * 0.5, mono: o.mono, fg: INK });
      l.mesh.position.set(0, h / 2, 0.145);
      board.add(l.mesh);
      for (const sx of [-1, 1]) {
        const x = sx * (w / 2 - 0.25);
        for (let i = 0; i < Math.round(drop0 / 0.22); i++) board.add(mk((b) => b.box(x - 0.045, h + i * 0.22, -0.045, x + 0.045, h + i * 0.22 + 0.16, 0.045, col(i % 2 ? 0x9fa8ad : 0xb9c0c4, 0.03)), M, false));
      }
      return mount2(o, { root: g, board, label: l, set: l.set, w, h });
    };

    // ------------------------------------------------------------------ light and arrows
    /** A soft contact shadow lying on the bench. */
    S.blob = (x, z, w, d, a = 0.8, o = {}) => {
      const m = track(new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: getBlobTex(), transparent: true, opacity: a, depthWrite: false })));
      own.mats.push(m.material);
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, 0.006, z);
      m.renderOrder = 1;
      if (o.parent !== null) (o.parent || parent).add(m);
      return m;
    };
    /** A golden glow on the bench (additive, pulses). Free it by m.removeFromParent(). */
    S.halo = (x, z, w, d, o = {}) => {
      const m = track(new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: getHaloTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.9 })));
      own.mats.push(m.material);
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, o.y ?? 0.012, z);
      m.renderOrder = 2;
      (o.parent || parent).add(m);
      if (o.pulse !== false) own.halos.push(m);
      return m;
    };
    /** A bobbing blocky arrow that says "click here". Built pointing down; rotZ turns it (+90 deg points right, -90 deg left). */
    S.arrow = (x, y, z, rotZ = 0, scale = 0.5, o = {}) => {
      const g = new THREE.Group();
      const inner = mk((b) => {
        const k = { emissive: 0.8 };
        const e = 0.09;
        b.box(-0.3 - e, 0.55 - e, -0.22, 0.3 + e, 1.5 + e, -0.16, 'ink');
        b.box(-0.8 - e, 0.0 - e, -0.22, 0.8 + e, 0.55 + e, -0.16, 'ink');
        b.box(-0.5 - e, -0.4 - e, -0.22, 0.5 + e, 0.0, -0.16, 'ink');
        b.box(-0.2 - e, -0.7 - e, -0.22, 0.2 + e, -0.4, -0.16, 'ink');
        b.box(-0.3, 0.55, -0.2, 0.3, 1.5, 0.2, 'flower_yellow', k);
        b.box(-0.8, 0.0, -0.2, 0.8, 0.55, 0.2, 'flower_yellow', k);
        b.box(-0.5, -0.4, -0.2, 0.5, 0.0, 0.2, 'flower_yellow', k);
        b.box(-0.2, -0.7, -0.2, 0.2, -0.4, 0.2, 'flower_yellow', k);
      }, M, false);
      g.add(inner);
      g.rotation.z = rotZ;
      g.scale.setScalar(scale);
      g.position.set(x, y, z);
      g.userData = { x0: x, y0: y, z0: z, rotZ, bob: o.bob ?? 0.28 };
      (o.parent || parent).add(g);
      own.arrows.push(g);
      return g;
    };
    S.hideArrows = () => own.arrows.forEach((a) => (a.visible = false));

    // ------------------------------------------------------------------ eggs, nests, trays, boards of wood
    /** An egg (blocks, 0.36 wide, 0.5 high). { root }. */
    const egg = (o = {}) => {
      const hex = o.hex ?? 0xf6efe2;
      const g = grp('egg');
      g.add(mk((b) => {
        b.box(-0.09, 0, -0.09, 0.09, 0.08, 0.09, col(hex, 0.01));
        b.box(-0.17, 0.08, -0.17, 0.17, 0.3, 0.17, col(hex, 0.01));
        b.box(-0.12, 0.3, -0.12, 0.12, 0.42, 0.12, col(hex, 0.01));
        b.box(-0.07, 0.42, -0.07, 0.07, 0.49, 0.07, col(hex, 0.01));
      }, M, false));
      return mount2(o, { root: g });
    };
    /** A straw nest (0.9 x 0.9); eggs in it via o.eggs = n. { root, eggs: [root], rim }. */
    const nest = (o = {}) => {
      const g = grp('nest');
      g.add(mk((b) => {
        const c = [0xd8a84e, 0xe7bc62, 0xc89a40];
        b.box(-0.45, 0, -0.45, 0.45, 0.1, 0.45, col(c[0], 0.05));
        for (const [x0, z0, x1, z1] of [[-0.5, -0.5, 0.5, -0.34], [-0.5, 0.34, 0.5, 0.5], [-0.5, -0.34, -0.34, 0.34], [0.34, -0.34, 0.5, 0.34]]) b.box(x0, 0.04, z0, x1, 0.26, z1, col(c[(x0 * 7 + z0 * 3) & 1 ? 1 : 2], 0.05));
        for (let k = 0; k < 8; k++) b.box(-0.5 + rnd(), 0.2 + rnd() * 0.1, -0.5 + rnd(), -0.4 + rnd() * 0.98, 0.3 + rnd() * 0.08, -0.45 + rnd() * 0.95, col(0xe9c46a, 0.06));
      }));
      const eggs = [];
      const n = o.eggs ?? 0;
      for (let i = 0; i < n; i++) {
        const a = (i / Math.max(1, n)) * Math.PI * 2 + 0.6;
        const e = egg({ parent: g, x: n === 1 ? 0 : Math.cos(a) * 0.17, y: 0.1, z: n === 1 ? 0 : Math.sin(a) * 0.17 });
        e.root.scale.setScalar(0.85);
        eggs.push(e.root);
      }
      return mount2(o, { root: g, eggs });
    };
    /** A long wooden tray with n hollows (spacing o.gap); { root, hollow(i) -> {x, z} in the tray's frame, length }. */
    const tray = (n, o = {}) => {
      const gap = o.gap ?? 1.15;
      const len = n * gap + 0.5;
      const g = grp('tray');
      g.add(mk((b) => {
        b.box(-len / 2, 0, -0.62, len / 2, 0.22, 0.62, col(0x6b4a2f, 0.02));
        b.box(-len / 2, 0.22, 0.5, len / 2, 0.34, 0.62, col(0x8a6038, 0.02));
        b.box(-len / 2, 0.22, -0.62, len / 2, 0.34, -0.5, col(0x8a6038, 0.02));
        b.box(-len / 2, 0.22, -0.5, -len / 2 + 0.12, 0.34, 0.5, col(0x8a6038, 0.02));
        b.box(len / 2 - 0.12, 0.22, -0.5, len / 2, 0.34, 0.5, col(0x8a6038, 0.02));
        for (let i = 0; i < n; i++) {
          const cx = -len / 2 + 0.25 + gap * (i + 0.5);
          b.box(cx - 0.4, 0.22, -0.4, cx + 0.4, 0.25, 0.4, col(0x3a2618, 0.02));
        }
      }));
      g.add(S.blob(0, 0.1, len + 1.2, 2.0, 0.5, { parent: null }));
      return mount2(o, { root: g, length: len, hollow: (i) => ({ x: -len / 2 + 0.25 + gap * (i + 0.5), z: 0 }), top: 0.25 });
    };
    /** A flat wooden board lying on the bench with a name plank on its front: plank(len, { name }). { root, top }. */
    const plank = (len, o = {}) => {
      const g = grp('plank');
      g.add(mk((b) => {
        b.box(-len / 2, 0, -0.75, len / 2, 0.24, 0.75, col(0x9c7040, 0.03));
        for (let i = 0; i < Math.ceil(len / 1.6); i++) b.box(-len / 2 + i * 1.6, 0.24, -0.75, Math.min(len / 2, -len / 2 + i * 1.6 + 1.55), 0.27, 0.75, col([0xb88a55, 0xc4955e, 0xaa7b4b][i % 3], 0.04));
        b.box(-len / 2 - 0.05, 0, -0.8, -len / 2 + 0.12, 0.34, 0.8, col(0x5e4129, 0.02));
        b.box(len / 2 - 0.12, 0, -0.8, len / 2 + 0.05, 0.34, 0.8, col(0x5e4129, 0.02));
      }));
      let namePlate = null;
      if (o.name) {
        namePlate = plate(o.name, Math.max(1.5, o.name.length * 0.3 + 0.7), 0.56, { bg: YELLOW, mono: true, size: 0.34, bodyHex: 0x4a3323, parent: g, x: -len / 2 + 1.1, y: 0.02, z: 0.9 });
        namePlate.root.rotation.x = -0.25;
      }
      g.add(S.blob(0, 0.1, len + 1.4, 2.4, 0.6, { parent: null }));
      return mount2(o, { root: g, top: 0.27, namePlate });
    };

    // ------------------------------------------------------------------ crates (variables), baskets, bales
    /** A box with a name plate on the front and a hinged lid. crate(name, { value, kind, open, lift }). { root, lid, valuePlate, open(), close(), putValue(text, kind) }. */
    const crate = (name, o = {}) => {
      const CW = o.w ?? 2.5;
      const CD = o.d ?? 1.8;
      const H = 1.0;
      const lift = o.lift ?? 0;
      const g = grp(`crate:${name}`);
      const frame = grp('frame', g);
      frame.position.y = lift;
      frame.add(mk((b) => {
        const boards = [0x9c7040, 0xb08050, 0xa5784a, 0xb08050];
        b.box(-CW / 2, 0, -CD / 2, CW / 2, 0.14, CD / 2, col(0x4a3323, 0.02));
        for (let i = 0; i < 4; i++) {
          const y0 = 0.14 + i * 0.215;
          b.box(-CW / 2, y0, CD / 2 - 0.14, CW / 2, y0 + 0.2, CD / 2, col(boards[i], 0.03));
          b.box(-CW / 2, y0, -CD / 2, CW / 2, y0 + 0.2, -CD / 2 + 0.14, col(boards[(i + 1) % 4], 0.03));
          b.box(-CW / 2, y0, -CD / 2 + 0.14, -CW / 2 + 0.14, y0 + 0.2, CD / 2 - 0.14, col(boards[(i + 2) % 4], 0.03));
          b.box(CW / 2 - 0.14, y0, -CD / 2 + 0.14, CW / 2, y0 + 0.2, CD / 2 - 0.14, col(boards[(i + 3) % 4], 0.03));
        }
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(sx * (CW / 2 - 0.1) - 0.1, 0, sz * (CD / 2 - 0.1) - 0.1, sx * (CW / 2 - 0.1) + 0.1, H, sz * (CD / 2 - 0.1) + 0.1, col(0x4a3323, 0.02));
      }));
      if (lift > 0) {
        g.add(mk((b) => {
          b.box(-CW / 2 - 0.15, 0, -CD / 2 - 0.1, CW / 2 + 0.15, lift, CD / 2 + 0.5, col(0x5e4129, 0.02));
          b.box(-CW / 2 - 0.15, 0, CD / 2 + 0.5, CW / 2 + 0.15, 0.12, CD / 2 + 0.52, col(0x3a2618, 0.02));
        }));
      }
      const np = plate(name, Math.max(1.9, name.length * 0.22 + 0.5), 0.62, { bg: YELLOW, size: 0.36, mono: true, bodyHex: 0x4a3323, parent: frame, y: 0.1, z: CD / 2 + 0.3 });
      np.root.rotation.x = -0.2;
      // the value plate leans on the back wall, half above the rim; it sinks when the lid is shut
      const vroot = grp('value', frame);
      vroot.position.set(0, 0, 0);
      let vp = null;
      const mkValue = (text, kind) => {
        const k = KIND[kind || 'value'];
        const p = plate(text, 1.2, 0.95, { bg: hexCss(k.hex), fg: k.fg, size: 0.64, mono: true, parent: vroot, y: 0.5, z: -CD / 2 + 0.3, bodyHex: 0x4a3323 });
        p.root.rotation.x = -0.12;
        return p;
      };
      if (o.value !== undefined && o.value !== null) vp = mkValue(o.value, o.kind);
      const hinge = grp('lid', frame);
      hinge.position.set(0, H, -CD / 2);
      hinge.add(mk((b) => {
        b.box(-CW / 2 - 0.04, 0, 0, CW / 2 + 0.04, 0.06, CD + 0.04, col(0xc4955e, 0.03));
        b.box(-CW / 2 - 0.04, 0.06, 0, CW / 2 + 0.04, 0.12, CD + 0.04, col(0x8a6038, 0.03));
        b.box(-CW / 2 + 0.3, 0.12, 0.2, -CW / 2 + 0.55, 0.2, CD - 0.2, col(0x5e4129, 0.03));
        b.box(CW / 2 - 0.55, 0.12, 0.2, CW / 2 - 0.3, 0.2, CD - 0.2, col(0x5e4129, 0.03));
      }));
      const OPEN = -2.35;
      let isOpen = o.open !== false;
      hinge.rotation.x = isOpen ? OPEN : 0;
      vroot.position.y = isOpen ? 0 : -0.75;
      const part = {
        root: g, frame, lid: hinge, name, CW, CD, H,
        get valuePlate() {
          return vp;
        },
        get isOpen() {
          return isOpen;
        },
        async open() {
          isOpen = true;
          tween(vroot.position, { y: 0 }, { duration: 0.3, ease: ease.outBack });
          return swing(hinge, { x: OPEN }, { duration: 0.45 });
        },
        async close() {
          isOpen = false;
          await swing(hinge, { x: 0 }, { duration: 0.28, ease: ease.inQuad });
          puff(g.position.x, g.position.y + H + lift, g.position.z + CD / 2, 3);
          tween(vroot.position, { y: -0.75 }, { duration: 0.2 });
          return shake(g, { axis: 'z', amp: 0.03, duration: 0.3 });
        },
        /** The old value hops out (and goes away); a new plate drops in. Returns the new plate part. */
        async putValue(text, kind) {
          const old = vp;
          if (old) {
            await hop(old.root, { y: 2.6, z: old.root.position.z + 0.4, x: old.root.position.x + 1.6 }, { duration: 0.45, h: 0.5, land: false });
            old.root.removeFromParent();
          }
          vp = mkValue(text, kind);
          await drop(vp.root, { from: 2.4, duration: 0.5, puff: false });
          return vp;
        },
        setValue(text, kind) {
          vp?.root.removeFromParent();
          vp = mkValue(text, kind);
          return vp;
        },
      };
      g.add(S.blob(0, CD / 2 - 0.5, CW + 1.2, CD + 1.7, 0.7, { parent: null }));
      return mount2(o, part);
    };
    /** A woven basket with a name plate: basket(name, { w }). { root, name, slot (a point inside, local), shake() }. */
    const basket = (name, o = {}) => {
      const w = o.w ?? 2.1;
      const d = o.d ?? 1.4;
      const h = 1.0;
      const g = grp(`basket:${name}`);
      g.add(mk((b) => {
        const t = [0xb89a6a, 0xa4834f];
        for (let i = 0; i < 5; i++) {
          const y0 = i * 0.2;
          const ins = i * 0.035;
          for (let j = 0; j < 6; j++) {
            const c = t[(i + j) & 1];
            const x0 = -w / 2 + ins + (j * (w - ins * 2)) / 6;
            const x1 = -w / 2 + ins + ((j + 1) * (w - ins * 2)) / 6;
            b.box(x0, y0, d / 2 - ins - 0.1, x1, y0 + 0.19, d / 2 - ins, col(c, 0.03));
            b.box(x0, y0, -d / 2 + ins, x1, y0 + 0.19, -d / 2 + ins + 0.1, col(c, 0.03));
          }
          for (let j = 0; j < 4; j++) {
            const c = t[(i + j + 1) & 1];
            const z0 = -d / 2 + ins + (j * (d - ins * 2)) / 4;
            const z1 = -d / 2 + ins + ((j + 1) * (d - ins * 2)) / 4;
            b.box(-w / 2 + ins, y0, z0, -w / 2 + ins + 0.1, y0 + 0.19, z1, col(c, 0.03));
            b.box(w / 2 - ins - 0.1, y0, z0, w / 2 - ins, y0 + 0.19, z1, col(c, 0.03));
          }
        }
        b.box(-w / 2 + 0.1, 0, -d / 2 + 0.1, w / 2 - 0.1, 0.1, d / 2 - 0.1, col(0x6b4a2f, 0.02));
        b.box(-w / 2 - 0.04, h, -d / 2 - 0.04, w / 2 + 0.04, h + 0.1, -d / 2 + 0.12, col(0x7a5233, 0.02));
        b.box(-w / 2 - 0.04, h, d / 2 - 0.12, w / 2 + 0.04, h + 0.1, d / 2 + 0.04, col(0x7a5233, 0.02));
        b.box(-w / 2 - 0.04, h, -d / 2 - 0.04, -w / 2 + 0.12, h + 0.1, d / 2 + 0.04, col(0x7a5233, 0.02));
        b.box(w / 2 - 0.12, h, -d / 2 - 0.04, w / 2 + 0.04, h + 0.1, d / 2 + 0.04, col(0x7a5233, 0.02));
        // a handle arc behind
        b.box(-w / 2 + 0.1, h, -d / 2 + 0.02, -w / 2 + 0.24, h + 0.8, -d / 2 + 0.14, col(0x7a5233, 0.02));
        b.box(w / 2 - 0.24, h, -d / 2 + 0.02, w / 2 - 0.1, h + 0.8, -d / 2 + 0.14, col(0x7a5233, 0.02));
        b.box(-w / 2 + 0.1, h + 0.8, -d / 2 + 0.02, w / 2 - 0.1, h + 0.94, -d / 2 + 0.14, col(0x7a5233, 0.02));
      }));
      const np = plate(name, Math.max(1.3, name.length * 0.22 + 0.45), 0.56, { bg: YELLOW, size: 0.34, mono: true, bodyHex: 0x4a3323, parent: g, y: 0.18, z: d / 2 + 0.16 });
      np.root.rotation.x = -0.12;
      g.add(S.blob(0, 0.2, w + 1.1, d + 1.3, 0.6, { parent: null }));
      return mount2(o, { root: g, name, w, d, h, slot: new THREE.Vector3(0, 0.5, 0), shake: (a) => shake(g, { amp: 0.06, ...a }) });
    };
    /** A block of hay with its number on a plate (the approved bale). { root, plate, w, h }. */
    const bale = (n, o = {}) => {
      const BW = 2.5;
      const BD = 1.7;
      const BH = 0.88;
      const g = grp(`bale${n}`);
      g.add(mk((b) => {
        const tones = [0xd8a84e, 0xe7bc62, 0xc89a40, 0xdcae52];
        for (let i = 0; i < 8; i++) {
          for (let j = 0; j < 2; j++) {
            const lift = (rnd() - 0.5) * 0.03;
            b.box(-BW / 2 + (i * BW) / 8, (j * BH) / 2, -BD / 2, -BW / 2 + ((i + 1) * BW) / 8, ((j + 1) * BH) / 2 + lift, BD / 2, col(tones[(i + j * 3 + n) % 4], 0.05));
          }
        }
        for (let k = 0; k < 14; k++) {
          const x = -BW / 2 + rnd() * BW;
          const y = rnd() * BH;
          b.box(x, y, BD / 2, x + 0.05, y + 0.06 + rnd() * 0.1, BD / 2 + 0.1 + rnd() * 0.14, col(0xeacb7c, 0.06));
        }
        for (const x of [-0.7, 0.55]) b.box(x, 0, -BD / 2 - 0.03, x + 0.14, BH + 0.03, BD / 2 + 0.03, col(0x9a7a4a, 0.03));
      }));
      const l = label(String(n), 1.0, 0.64, { bg: o.hot ? YELLOW : CREAM, size: 0.5, mono: true, ring: o.hot ? HOT : null });
      l.mesh.position.set(0, BH / 2 - 0.02, BD / 2 + 0.215);
      g.add(l.mesh);
      g.add(mk((b) => b.box(-0.5, BH / 2 - 0.34, BD / 2 + 0.03, 0.5, BH / 2 + 0.3, BD / 2 + 0.2, col(0x6b4a2f, 0.02))));
      return mount2(o, { root: g, label: l, w: BW, d: BD, h: BH, set: l.set });
    };

    // ------------------------------------------------------------------ animals and crops
    // Animals: legs hang from hip pivots, the head from a neck pivot. walkTo/hopTo turn them toward where they go.
    const animal = (kind, o = {}) => {
      const g = grp(kind);
      const body = grp('body', g);
      const A = {
        sheep: { bw: 1.15, bh: 0.95, bd: 1.5, leg: 0.5, lw: 0.2, ly: 0 },
        cow: { bw: 1.1, bh: 0.95, bd: 1.75, leg: 0.55, lw: 0.24 },
        goat: { bw: 0.8, bh: 0.78, bd: 1.3, leg: 0.58, lw: 0.17 },
        pig: { bw: 1.05, bh: 0.88, bd: 1.4, leg: 0.34, lw: 0.24 },
      }[kind];
      const { bw, bh, bd, leg, lw } = A;
      const furs = {
        sheep: [0xf1e3c6, 0xeadbbb, 0xf6efe2],
        cow: [0xf7f4ee, 0xf1ede4],
        goat: [0xd9c6a4, 0xcdb792, 0xe2d2b2],
        pig: [0xf2b8a8, 0xeaa797, 0xf6c3b4],
      }[kind];
      body.add(mk((b) => {
        if (kind === 'sheep') {
          // chunky wool: a core with puffs standing out
          b.box(-bw / 2, leg, -bd / 2, bw / 2, leg + bh, bd / 2, col(furs[0], 0.02));
          for (let i = 0; i < 12; i++) {
            const x = -bw / 2 - 0.05 + rnd() * (bw - 0.2);
            const y = leg + 0.05 + rnd() * (bh - 0.3);
            const z = -bd / 2 - 0.05 + rnd() * (bd - 0.2);
            b.box(x, y, z, x + 0.28, y + 0.26, z + 0.28, col(furs[i % 3], 0.03));
          }
          b.box(-bw / 2 - 0.08, leg + 0.12, -bd / 2 + 0.2, -bw / 2, leg + bh - 0.12, bd / 2 - 0.2, col(furs[1], 0.03));
          b.box(bw / 2, leg + 0.12, -bd / 2 + 0.2, bw / 2 + 0.08, leg + bh - 0.12, bd / 2 - 0.2, col(furs[2], 0.03));
          b.box(-0.2, leg + bh, -0.3, 0.2, leg + bh + 0.14, 0.3, col(furs[0], 0.03));
        } else {
          b.box(-bw / 2, leg, -bd / 2, bw / 2, leg + bh, bd / 2, col(furs[0], 0.02));
          b.box(-bw / 2 + 0.05, leg - 0.04, -bd / 2 + 0.05, bw / 2 - 0.05, leg + 0.1, bd / 2 - 0.05, col(furs[1], 0.02));
          if (kind === 'cow') {
            const bn = 0x6b4a2f;
            b.box(-bw / 2 - 0.03, leg + 0.4, -0.5, -bw / 2 + 0.2, leg + bh - 0.05, 0.2, col(bn, 0.03));
            b.box(bw / 2 - 0.2, leg + 0.3, 0.05, bw / 2 + 0.03, leg + bh - 0.2, 0.65, col(bn, 0.03));
            b.box(-0.3, leg + bh - 0.02, -0.7, 0.3, leg + bh + 0.04, -0.05, col(bn, 0.03));
            b.box(-0.08, leg + 0.2, -bd / 2 - 0.3, 0.08, leg + bh - 0.1, -bd / 2, col(furs[1], 0.02)); // tail
            b.box(-0.1, leg + 0.0, -bd / 2 - 0.3, 0.1, leg + 0.3, -bd / 2 - 0.1, col(bn, 0.03));
          }
          if (kind === 'goat') b.box(-0.06, leg + 0.3, -bd / 2 - 0.2, 0.06, leg + bh - 0.1, -bd / 2, col(furs[1], 0.02));
          if (kind === 'pig') b.box(-0.08, leg + bh - 0.2, -bd / 2 - 0.2, 0.08, leg + bh - 0.05, -bd / 2, col(0xe0907f, 0.02));
        }
      }));
      const head = grp('head', body);
      const hy = leg + bh * 0.62;
      head.position.set(0, hy, bd / 2 - 0.05);
      const faceHex = { sheep: 0x4a3a30, cow: 0xf7f4ee, goat: 0xd9c6a4, pig: 0xf2b8a8 }[kind];
      const hw = { sheep: 0.58, cow: 0.64, goat: 0.48, pig: 0.62 }[kind];
      head.add(mk((b) => {
        const hh = hw * 0.95;
        b.box(-hw / 2, -0.12, 0.02, hw / 2, -0.12 + hh, 0.02 + hw, col(faceHex, 0.02));
        b.box(-hw / 2 - 0.02, hh - 0.12, 0.0, hw / 2 + 0.02, hh - 0.02, 0.14, col(furs[0], 0.02)); // forelock / poll
        const eyeY = 0.2;
        for (const sx of [-1, 1]) {
          b.box(sx * (hw / 2 - 0.12) - 0.05, eyeY, 0.02 + hw - 0.01, sx * (hw / 2 - 0.12) + 0.05, eyeY + 0.12, 0.02 + hw + 0.03, 'ink');
        }
        if (kind === 'sheep') {
          for (const sx of [-1, 1]) b.box(sx * (hw / 2) + (sx > 0 ? 0 : -0.26), 0.02, 0.12, sx * (hw / 2) + (sx > 0 ? 0.26 : 0), 0.2, 0.38, col(0x4a3a30, 0.02));
        }
        if (kind === 'cow') {
          b.box(-hw / 2 + 0.04, -0.14, hw - 0.04, hw / 2 - 0.04, 0.1, hw + 0.2, col(0xf2b8a8, 0.02));
          for (const sx of [-1, 1]) {
            b.box(sx * (hw / 2 + 0.02) - 0.07, hh - 0.2, 0.18, sx * (hw / 2 + 0.2) + 0.07, hh - 0.08, 0.34, col(0xf2ede4, 0.02));
            b.box(sx * (hw / 2 - 0.06) - 0.05, hh - 0.04, 0.2, sx * (hw / 2 - 0.06) + 0.05, hh + 0.24, 0.3, col(0xece5d8, 0.02));
          }
          b.box(-hw / 2 - 0.02, 0.32, 0.12, -hw / 2 + 0.22, hh - 0.14, hw - 0.1, col(0x6b4a2f, 0.03));
        }
        if (kind === 'goat') {
          for (const sx of [-1, 1]) {
            b.box(sx * 0.12 - 0.04, hh - 0.04, 0.12, sx * 0.12 + 0.04, hh + 0.3, 0.2, col(0xcdb792, 0.02));
            b.box(sx * 0.12 - 0.04 + sx * 0.03, hh + 0.26, 0.04, sx * 0.12 + 0.04 + sx * 0.03, hh + 0.34, 0.2, col(0xcdb792, 0.02));
            b.box(sx * (hw / 2) + (sx > 0 ? 0 : -0.24), 0.28, 0.08, sx * (hw / 2) + (sx > 0 ? 0.24 : 0), 0.38, 0.28, col(0xcdb792, 0.02));
          }
          b.box(-0.05, -0.34, 0.02 + hw - 0.08, 0.05, -0.1, 0.02 + hw, col(0xf1e3c6, 0.02));
        }
        if (kind === 'pig') {
          b.box(-0.2, -0.08, hw, 0.2, 0.14, hw + 0.2, col(0xe0907f, 0.02));
          b.box(-0.1, -0.02, hw + 0.2, -0.04, 0.08, hw + 0.22, col(0x6a3a30, 0.02));
          b.box(0.04, -0.02, hw + 0.2, 0.1, 0.08, hw + 0.22, col(0x6a3a30, 0.02));
          for (const sx of [-1, 1]) b.box(sx * (hw / 2) - (sx > 0 ? 0.2 : 0.02), hh - 0.12, 0.16, sx * (hw / 2) + (sx > 0 ? 0.04 : -0.2) + (sx > 0 ? 0.16 : 0), hh + 0.06, 0.34, col(0xe0907f, 0.02));
        }
      }));
      const legs = [];
      const legHex = { sheep: 0x4a3a30, cow: 0xece5d8, goat: 0xcdb792, pig: 0xe0907f }[kind];
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const lg = grp('leg', body);
        lg.position.set(sx * (bw / 2 - lw / 2 - 0.08), leg, sz * (bd / 2 - lw / 2 - 0.12));
        lg.add(mk((b) => {
          b.box(-lw / 2, -leg, -lw / 2, lw / 2, 0, lw / 2, col(legHex, 0.02));
          b.box(-lw / 2 - 0.02, -leg, -lw / 2 - 0.02, lw / 2 + 0.02, -leg + 0.1, lw / 2 + 0.06, col(0x3a3d42, 0.02));
        }));
        legs.push(lg);
      }
      g.add(S.blob(0, 0, bw + 0.9, bd + 0.9, 0.55, { parent: null }));
      const part = {
        root: g, body, head, legs, kind, size: { w: bw, h: leg + bh + hw, d: bd },
        faceTo(x, z, d = 0.25) {
          const a = Math.atan2(x - g.position.x, z - g.position.z);
          return tween(g.rotation, { y: a }, { duration: d, ease: ease.inOutSine });
        },
        /** Walks to { x, z } on a straight line, legs swinging; turns toward the way first and to +z after if o.faceFront. */
        async walkTo(to, o2 = {}) {
          const x0 = g.position.x;
          const z0 = g.position.z;
          const len = Math.hypot(to.x - x0, to.z - z0);
          if (len < 1e-3) return true;
          g.rotation.y = Math.atan2(to.x - x0, to.z - z0);
          const ok = await run(o2.duration ?? len / 2.2, (e) => {
            g.position.x = x0 + (to.x - x0) * e;
            g.position.z = z0 + (to.z - z0) * e;
            const ph = e * len * 3.2;
            legs.forEach((l, i) => (l.rotation.x = Math.sin(ph + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.55 * (e < 1 ? 1 : 0)));
            body.position.y = Math.abs(Math.sin(ph)) * 0.05 * (e < 1 ? 1 : 0);
            head.rotation.x = Math.sin(ph * 2) * 0.05;
          });
          legs.forEach((l) => (l.rotation.x = 0));
          body.position.y = 0;
          if (ok && o2.faceFront !== false) await tween(g.rotation, { y: o2.ry ?? 0 }, { duration: 0.25, ease: ease.inOutSine });
          return ok;
        },
        hopTo(to, o2 = {}) {
          if (to.x !== undefined || to.z !== undefined) g.rotation.y = Math.atan2((to.x ?? g.position.x) - g.position.x, (to.z ?? g.position.z) - g.position.z);
          return hop(g, to, { h: 1.0, ...o2 });
        },
        jump: () => hop(g, {}, { h: 0.6, duration: 0.4 }),
        nod: () => tween(head.rotation, { x: 0.5 }, { duration: 0.15 }).then(() => tween(head.rotation, { x: 0 }, { duration: 0.3, ease: ease.outBack })),
      };
      return mount2(o, part);
    };
    /** A hen (about 1.5 high): { root, head, squat() -> Promise, peck() }. */
    const hen = (o = {}) => {
      const g = grp('hen');
      const s = o.s ?? 1.25;
      const bodyG = grp('bodyG', g);
      bodyG.add(mk((b) => {
        b.box(-0.36, 0.5, -0.5, 0.36, 1.18, 0.5, col(0xf7f4ee, 0.02));
        b.box(-0.28, 1.18, -0.38, 0.28, 1.3, 0.34, col(0xf1ede4, 0.02));
        b.box(-0.12, 0.86, -0.7, 0.12, 1.5, -0.5, col(0xf1ede4, 0.02)); // tail
        for (const sx of [-1, 1]) b.box(sx * 0.36 - (sx < 0 ? 0.1 : 0), 0.62, -0.28, sx * 0.36 + (sx > 0 ? 0.1 : 0), 1.12, 0.3, col(0xeadfc6, 0.02)); // wings
        for (const sx of [-1, 1]) {
          b.box(sx * 0.16 - 0.04, 0.0, -0.04, sx * 0.16 + 0.04, 0.5, 0.04, col(0xf5bd4a, 0.02));
          b.box(sx * 0.16 - 0.12, 0, -0.04, sx * 0.16 + 0.12, 0.05, 0.26, col(0xf5bd4a, 0.02));
        }
      }));
      const neck = grp('neck', bodyG);
      neck.position.set(0, 1.16, 0.38);
      neck.add(mk((b) => {
        b.box(-0.22, 0, -0.24, 0.22, 0.46, 0.2, col(0xf7f4ee, 0.02));
        b.box(-0.05, 0.46, -0.14, 0.05, 0.66, 0.1, col(0xd9482e, 0.02));
        b.box(-0.05, 0.3, 0.2, 0.05, 0.4, 0.3, col(0xf5bd4a, 0.02)); // beak
        b.box(-0.03, 0.26, 0.2, 0.03, 0.32, 0.26, col(0xd9482e, 0.02));
        b.box(-0.1, 0.16, 0.2, 0.1, 0.3, 0.38, col(0xf5bd4a, 0.02));
        b.box(-0.04, 0.04, 0.18, 0.04, 0.16, 0.26, col(0xd9482e, 0.02));
        for (const sx of [-1, 1]) b.box(sx * 0.22 - 0.02, 0.3, 0.02, sx * 0.22 + 0.02, 0.4, 0.1, 'ink');
      }));
      g.scale.setScalar(s * 0.65);
      const holder = grp('hen', null);
      holder.add(g);
      holder.add(S.blob(0, 0, 1.9, 2.2, 0.55, { parent: null }));
      const part = {
        root: holder, head: neck, bodyG,
        async squat() {
          if (reduced()) return true;
          await tween(bodyG.position, { y: -0.28 }, { duration: 0.18, ease: ease.outQuad });
          return tween(bodyG.position, { y: 0 }, { duration: 0.35, ease: ease.outBack });
        },
        async peck() {
          await tween(neck.rotation, { x: 0.7 }, { duration: 0.12 });
          return tween(neck.rotation, { x: 0 }, { duration: 0.25, ease: ease.outBack });
        },
        faceTo: (x, z) => tween(holder.rotation, { y: Math.atan2(x - holder.position.x, z - holder.position.z) }, { duration: 0.25 }),
      };
      return mount2(o, part);
    };
    /** A crop: kind wheat | carrot | pumpkin | sunflower | cabbage. { root, grow() }. */
    const crop = (kind, o = {}) => {
      const g = grp(`crop:${kind}`);
      const s = o.s ?? 1;
      g.add(mk((b) => {
        if (kind === 'wheat') {
          for (const [x, z, h] of [[-0.16, -0.1, 0.95], [0.12, -0.14, 1.05], [-0.04, 0.12, 0.9], [0.18, 0.1, 0.98], [-0.2, 0.14, 1.0]]) {
            b.box(x - 0.025, 0, z - 0.025, x + 0.025, h, z + 0.025, col(0xc89a40, 0.03));
            b.box(x - 0.07, h - 0.05, z - 0.06, x + 0.07, h + 0.3, z + 0.06, col(0xe7bc62, 0.04));
          }
        } else if (kind === 'carrot') {
          b.box(-0.12, 0.0, -0.12, 0.12, 0.16, 0.12, col(0xe0653c, 0.04));
          for (const [x, z, h] of [[-0.1, 0, 0.55], [0.08, -0.06, 0.65], [0.02, 0.08, 0.5]]) b.box(x - 0.04, 0.16, z - 0.04, x + 0.04, 0.16 + h, z + 0.04, col(0x5a9644, 0.04));
        } else if (kind === 'pumpkin') {
          b.box(-0.34, 0.0, -0.3, 0.34, 0.5, 0.3, col(0xe08a2e, 0.04));
          b.box(-0.26, 0.5, -0.24, 0.26, 0.6, 0.24, col(0xea963a, 0.03));
          b.box(-0.06, 0.6, -0.06, 0.06, 0.78, 0.06, col(0x4f8a3c, 0.03));
          b.box(-0.01, 0.0, -0.31, 0.01, 0.5, 0.31, col(0xc97522, 0.02));
        } else if (kind === 'sunflower') {
          b.box(-0.04, 0, -0.04, 0.04, 1.3, 0.04, col(0x4f8a3c, 0.03));
          b.box(-0.22, 0.4, -0.04, 0.0, 0.46, 0.04, col(0x5a9644, 0.03));
          b.box(-0.26, 1.2, 0.04, 0.26, 1.72, 0.1, col(0xffd27a, 0.03));
          b.box(-0.1, 1.2, 0.1, 0.1, 1.72, 0.16, col(0xffd27a, 0.03));
          b.box(-0.14, 1.34, 0.09, 0.14, 1.58, 0.2, col(0x5a3b28, 0.03));
        } else {
          b.box(-0.3, 0.0, -0.3, 0.3, 0.4, 0.3, col(0x76b052, 0.04));
          b.box(-0.22, 0.4, -0.22, 0.22, 0.52, 0.22, col(0x86b85a, 0.04));
          b.box(-0.36, 0.06, -0.12, 0.36, 0.2, 0.12, col(0x5e9440, 0.04));
        }
      }));
      g.scale.setScalar(s);
      const part = {
        root: g, kind,
        grow(d = 0.5) {
          g.scale.setScalar(0.01);
          return tween(g.scale, { x: s, y: s, z: s }, { duration: d, ease: ease.outBack });
        },
      };
      return mount2(o, part);
    };
    /** A pumpkin on its own (0.85 wide): { root }. */
    const pumpkin = (o = {}) => mount2(o, { root: crop('pumpkin', { s: 1.25 }).root });

    // ------------------------------------------------------------------ gates, poles, scales, boards of fields
    /** Fence posts and two rails along x: fence(x0, x1, z) with a gap for a gate when o.gap = [a, b]. { root }. */
    const fence = (x0, x1, z, o = {}) => {
      const g = grp('fence');
      g.add(mk((b) => {
        const gap = o.gap ?? [1e9, 1e9];
        for (let x = x0; x <= x1 + 0.01; x += 1.6) {
          if (x > gap[0] + 0.01 && x < gap[1] - 0.01) continue;
          b.box(x - 0.1, 0, z - 0.1, x + 0.1, 1.5, z + 0.1, col(0x5e4129, 0.03));
        }
        for (const y of [0.5, 1.0]) {
          b.box(x0, y, z - 0.05, Math.min(x1, gap[0]), y + 0.16, z + 0.05, col(0x8a6038, 0.03));
          if (gap[1] < x1) b.box(Math.max(x0, gap[1]), y, z - 0.05, x1, y + 0.16, z + 0.05, col(0x8a6038, 0.03));
        }
      }));
      return mount2(o, { root: g });
    };
    /** A wooden gate between 2 posts; the leaf swings about the left post. { root, leaf, w, open(), close(), isOpen }. */
    const gate = (o = {}) => {
      const w = o.w ?? 3.4;
      const h = o.h ?? 2.1;
      const g = grp('gate');
      g.add(mk((b) => {
        for (const x of [-w / 2 - 0.2, w / 2 + 0.2]) b.box(x - 0.2, 0, -0.2, x + 0.2, h + 0.5, 0.2, col(0x4a3323, 0.02));
        b.box(-w / 2 - 0.45, h + 0.5, -0.25, -w / 2 - 0.05, h + 0.62, 0.25, col(0x5e4129, 0.02));
        b.box(w / 2 + 0.05, h + 0.5, -0.25, w / 2 + 0.45, h + 0.62, 0.25, col(0x5e4129, 0.02));
      }));
      const leaf = grp('leaf', g);
      leaf.position.set(-w / 2, 0, 0);
      leaf.add(mk((b) => {
        for (const y of [0.25, 0.9, 1.55]) b.box(0, y, -0.07, w, y + 0.34, 0.07, col(0xb88a55, 0.03));
        b.box(0, 0.1, -0.1, 0.22, h, 0.1, col(0x8a6038, 0.02));
        b.box(w - 0.22, 0.1, -0.1, w, h, 0.1, col(0x8a6038, 0.02));
        // diagonal brace in 5 steps
        for (let i = 0; i < 5; i++) b.box(0.22 + ((w - 0.44) * i) / 5, 0.25 + ((h - 0.7) * i) / 5, 0.07, 0.22 + ((w - 0.44) * (i + 1)) / 5, 0.55 + ((h - 0.7) * (i + 1)) / 5, 0.14, col(0x8a6038, 0.02));
      }));
      g.add(S.blob(0, 0, w + 1.6, 1.4, 0.6, { parent: null }));
      let isOpen = false;
      const part = {
        root: g, leaf, w, h,
        get isOpen() {
          return isOpen;
        },
        open() {
          isOpen = true;
          return swing(leaf, { y: -1.75 }, { duration: 0.8 });
        },
        close() {
          isOpen = false;
          return swing(leaf, { y: 0 }, { duration: 0.6 });
        },
      };
      return mount2(o, part);
    };
    /** A flag pole with a cloth flag: { root, flag, setText(t), raise(text) -> Promise, top }. The flag starts at the bottom. */
    const flagpole = (o = {}) => {
      const H = o.h ?? 5.4;
      const g = grp('flagpole');
      g.add(mk((b) => {
        b.box(-0.35, 0, -0.35, 0.35, 0.3, 0.35, col(0x5e4129, 0.02));
        b.box(-0.08, 0.3, -0.08, 0.08, H, 0.08, col(0xb89a6a, 0.02));
        b.box(-0.14, H, -0.14, 0.14, H + 0.2, 0.14, col(0xffd27a, 0.02));
      }));
      const flag = grp('flag', g);
      const fw = 1.7;
      const fh = 1.1;
      flag.position.set(0, 0.7, 0);
      const cloth = grp('cloth', flag);
      cloth.position.set(0.08, 0, 0);
      cloth.add(mk((b) => b.box(0, 0, -0.03, fw, fh, 0.03, col(0xf3e9d2, 0.01))));
      const l = label(o.text ?? '', fw - 0.1, fh - 0.1, { bg: CREAM, size: fh * 0.62, border: INK });
      l.mesh.position.set(fw / 2, fh / 2, 0.035);
      cloth.add(l.mesh);
      const back = l.mesh.clone();
      back.rotation.y = Math.PI;
      back.position.z = -0.035;
      cloth.add(back);
      cloth.scale.x = 0.2;
      if (o.raised) {
        flag.position.y = H - fh - 0.25;
        cloth.scale.x = 1;
      }
      g.add(S.blob(0, 0, 1.6, 1.6, 0.6, { parent: null }));
      const part = {
        root: g, flag, label: l, top: H, flagH: fh,
        setText(t) {
          l.set(t);
        },
        async raise(text) {
          if (text !== undefined) l.set(text);
          await tween(flag.position, { y: H - fh - 0.25 }, { duration: 0.7, ease: ease.outCubic });
          return tween(cloth.scale, { x: 1 }, { duration: 0.5, ease: ease.outBack });
        },
        async lower() {
          cloth.scale.x = 0.2;
          flag.position.y = 0.7;
          return true;
        },
        reset() {
          cloth.scale.x = 0.2;
          flag.position.y = 0.7;
        },
      };
      return mount2(o, part);
    };
    /** A wooden scale with a round dial from 0 to 5: { root, pan (landing point, local), setNeedle(v), weigh(v) -> Promise }. */
    const scale = (o = {}) => {
      const g = grp('scale');
      g.add(mk((b) => {
        b.box(-1.5, 0, -0.95, 1.5, 0.35, 0.95, col(0x6b4a2f, 0.02));
        b.box(-1.4, 0.35, -0.85, 1.4, 0.45, 0.85, col(0x8a6038, 0.02));
        b.box(-0.9, 0.45, -0.4, 0.9, 2.0, 0.4, col(0xb88a55, 0.03));
        b.box(-0.95, 1.9, -0.45, 0.95, 2.1, 0.45, col(0x8a6038, 0.02));
      }));
      const dial = label('', 1.4, 1.4, {
        bg: CREAM,
        draw: (c, w, h) => {
          c.fillStyle = INK;
          c.font = `700 ${0.17 * PPM}px "JetBrains Mono", ui-monospace, monospace`;
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          for (let v = 0; v <= 5; v++) {
            const a = (-135 + (v * 270) / 5) * (Math.PI / 180);
            const r = w * 0.34;
            c.fillText(String(v), w / 2 + Math.sin(a) * r, h / 2 - Math.cos(a) * r);
            for (let t = 0; t < 5; t++) {
              if (v === 5 && t > 0) break;
              const b2 = (-135 + ((v + t / 5) * 270) / 5) * (Math.PI / 180);
              c.beginPath();
              c.moveTo(w / 2 + Math.sin(b2) * w * 0.44, h / 2 - Math.cos(b2) * w * 0.44);
              c.lineTo(w / 2 + Math.sin(b2) * w * (t === 0 ? 0.39 : 0.41), h / 2 - Math.cos(b2) * w * (t === 0 ? 0.39 : 0.41));
              c.lineWidth = t === 0 ? 7 : 4;
              c.strokeStyle = INK;
              c.stroke();
            }
          }
        },
      });
      dial.mesh.position.set(0, 1.35, 0.42);
      g.add(dial.mesh);
      const needle = grp('needle', g);
      needle.position.set(0, 1.35, 0.46);
      needle.add(mk((b) => {
        b.box(-0.04, 0, -0.02, 0.04, 0.56, 0.04, col(0xc9503c, 0.02));
        b.box(-0.1, -0.1, -0.03, 0.1, 0.1, 0.06, col(0x3a3d42, 0.02));
      }, M, false));
      const pan = grp('pan', g);
      pan.position.set(0, 2.1, 0);
      pan.add(mk((b) => b.box(-1.0, 0, -0.7, 1.0, 0.1, 0.7, col(0xb9c0c4, 0.03))));
      const angle = (v) => -(-135 + (v * 270) / 5) * (Math.PI / 180);
      needle.rotation.z = angle(0);
      g.add(S.blob(0, 0, 4.2, 2.6, 0.6, { parent: null }));
      const part = {
        root: g, pan, needle, landing: new THREE.Vector3(0, 2.2, 0),
        setNeedle(v) {
          needle.rotation.z = angle(v);
        },
        async weigh(v) {
          if (reduced()) {
            needle.rotation.z = angle(v);
            pan.position.y = 2.1;
            return true;
          }
          tween(pan.position, { y: 1.97 }, { duration: 0.12, ease: ease.outQuad }).then(() => tween(pan.position, { y: 2.04 }, { duration: 0.5, ease: ease.outElastic }));
          return tween(needle.rotation, { z: angle(v) }, { duration: 1.3, ease: ease.outElastic });
        },
      };
      return mount2(o, part);
    };
    /** A number post: a stake with a plate on top (field edges, 0 to n). { root, plate }. */
    const numberPost = (text, o = {}) => {
      const g = grp('numberPost');
      g.add(mk((b) => b.box(-0.07, 0, -0.07, 0.07, o.h ?? 0.9, 0.07, col(0x4a3323, 0.02)), M, false));
      const p = plate(text, 0.62, 0.62, { bg: o.bg || CREAM, mono: true, size: 0.4, bodyHex: 0x4a3323, parent: g, y: o.h ?? 0.9, ring: o.ring });
      return mount2(o, { root: g, plate: p, set: p.set });
    };
    /** A field of cols x rows soil tiles with number posts along the top and the left side.
     *  { root, size, at(c, r) -> {x, z} (tile centre, local), box(c, r) -> Box3 (local), light(c, r, on), setCrop(c, r, kind) -> crop part, clearCrop(c, r), line(...) }
     *  Columns run along +x (right), rows along +z (toward the player). (c, r) both start at 0. */
    const field = (cols, rows, o = {}) => {
      const T = o.tile ?? 1.2;
      const gp = 0.08;
      const g = grp('field');
      const x0 = -(cols * T) / 2;
      const z0 = -(rows * T) / 2;
      g.add(mk((b) => {
        b.box(x0 - 0.3, 0, z0 - 0.3, x0 + cols * T + 0.3, 0.18, z0 + rows * T + 0.3, col(0x6b4a2f, 0.02));
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) b.box(x0 + c * T + gp, 0.18, z0 + r * T + gp, x0 + (c + 1) * T - gp, 0.3, z0 + (r + 1) * T - gp, col([0x5a3b28, 0x4f3322][(c + r) & 1], 0.03));
      }));
      g.add(S.blob(0, 0, cols * T + 1.8, rows * T + 1.8, 0.6, { parent: null }));
      const at = (c, r) => ({ x: x0 + (c + 0.5) * T, z: z0 + (r + 0.5) * T });
      const posts = { cols: [], rows: [] };
      for (let c = 0; c < cols; c++) posts.cols.push(numberPost(String(c), { parent: g, x: at(c, 0).x, z: z0 - 0.55, h: 0.42 }));
      for (let r = 0; r < rows; r++) posts.rows.push(numberPost(String(r), { parent: g, x: x0 - 0.65, z: at(0, r).z, h: 0.42 }));
      const lights = new Map();
      const cropsAt = new Map();
      const key = (c, r) => `${c},${r}`;
      const part = {
        root: g, size: T, cols, rows, posts, at,
        box: (c, r) => {
          const p = at(c, r);
          return new THREE.Box3(new THREE.Vector3(p.x - T / 2 + gp + g.position.x, 0, p.z - T / 2 + gp + g.position.z), new THREE.Vector3(p.x + T / 2 - gp + g.position.x, 0.9, p.z + T / 2 - gp + g.position.z));
        },
        light(c, r, on = true) {
          const k = key(c, r);
          if (!on) {
            lights.get(k)?.removeFromParent();
            lights.delete(k);
            return;
          }
          if (lights.has(k)) return;
          const p = at(c, r);
          const h = S.halo(p.x, p.z, T * 1.6, T * 1.6, { parent: g, y: 0.33 });
          lights.set(k, h);
        },
        setCrop(c, r, kind, s = 1) {
          this.clearCrop(c, r);
          const p = at(c, r);
          const cp = crop(kind, { parent: g, x: p.x, y: 0.3, z: p.z, s });
          cropsAt.set(key(c, r), cp);
          return cp;
        },
        clearCrop(c, r) {
          const cp = cropsAt.get(key(c, r));
          cp?.root.removeFromParent();
          cropsAt.delete(key(c, r));
        },
      };
      return mount2(o, part);
    };
    /** A water trough: { root, w }. */
    const trough = (o = {}) => {
      const w = o.w ?? 3.6;
      const g = grp('trough');
      g.add(mk((b) => {
        b.box(-w / 2, 0.3, -0.7, w / 2, 0.38, 0.7, col(0x5e4129, 0.02));
        for (let i = 0; i < 3; i++) {
          const y0 = 0.38 + i * 0.2;
          b.box(-w / 2, y0, 0.5, w / 2, y0 + 0.19, 0.7, col([0x9c7040, 0xb08050, 0xa5784a][i], 0.03));
          b.box(-w / 2, y0, -0.7, w / 2, y0 + 0.19, -0.5, col([0xa5784a, 0x9c7040, 0xb08050][i], 0.03));
          b.box(-w / 2, y0, -0.5, -w / 2 + 0.2, y0 + 0.19, 0.5, col(0x8a6038, 0.03));
          b.box(w / 2 - 0.2, y0, -0.5, w / 2, y0 + 0.19, 0.5, col(0x8a6038, 0.03));
        }
        for (const x of [-w / 2 + 0.2, w / 2 - 0.5]) b.box(x, 0, -0.65, x + 0.3, 0.3, 0.65, col(0x4a3323, 0.02));
        b.box(-w / 2 + 0.2, 0.6, -0.5, w / 2 - 0.2, 0.92, 0.5, col(0x3e8fb0, 0.02), { emissive: 0.12 });
      }));
      g.add(S.blob(0, 0, w + 1.1, 2.4, 0.6, { parent: null }));
      return mount2(o, { root: g, w });
    };
    /** A little wooden wagon; label on its side. { root, w }. */
    const wagon = (text, o = {}) => {
      const w = o.w ?? 2.1;
      const g = grp('wagon');
      g.add(mk((b) => {
        b.box(-w / 2, 0.3, -0.7, w / 2, 0.45, 0.7, col(0x5e4129, 0.02));
        for (let i = 0; i < 2; i++) {
          const y0 = 0.45 + i * 0.2;
          b.box(-w / 2, y0, 0.55, w / 2, y0 + 0.19, 0.7, col(0xa5784a, 0.03));
          b.box(-w / 2, y0, -0.7, w / 2, y0 + 0.19, -0.55, col(0xb08050, 0.03));
          b.box(-w / 2, y0, -0.55, -w / 2 + 0.15, y0 + 0.19, 0.55, col(0x8a6038, 0.03));
          b.box(w / 2 - 0.15, y0, -0.55, w / 2, y0 + 0.19, 0.55, col(0x8a6038, 0.03));
        }
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(sx * (w / 2 - 0.4) - 0.22, 0.02, sz * 0.74 - 0.05, sx * (w / 2 - 0.4) + 0.22, 0.46, sz * 0.74 + 0.05, col(0x3a3d42, 0.02));
        b.box(-w / 2 - 0.2, 0.45, -0.1, -w / 2, 0.58, 0.1, col(0x3a3d42, 0.02)); // coupling
        b.box(w / 2, 0.45, -0.1, w / 2 + 0.2, 0.58, 0.1, col(0x3a3d42, 0.02));
      }));
      let tg = null;
      if (text) tg = plate(text, 1.2, 0.46, { bg: YELLOW, size: 0.28, bodyHex: 0x4a3323, parent: g, y: 0.62, z: 0.76 });
      g.add(S.blob(0, 0, w + 0.8, 2.1, 0.5, { parent: null }));
      return mount2(o, { root: g, w, tag: tg, floor: new THREE.Vector3(0, 0.5, 0) });
    };
    /** A little train engine with a name plate: { root, w }. Faces +x. */
    const engine = (name, o = {}) => {
      const w = 2.8;
      const g = grp('engine');
      g.add(mk((b) => {
        b.box(-w / 2, 0.3, -0.75, w / 2, 0.45, 0.75, col(0x3a3d42, 0.02));
        b.box(-0.2, 0.45, -0.7, w / 2 - 0.05, 1.45, 0.7, col(0xc9503c, 0.02));
        b.box(-w / 2 + 0.05, 0.45, -0.75, -0.25, 1.9, 0.75, col(0x8a5a3e, 0.02));
        b.box(-w / 2 - 0.05, 1.9, -0.85, -0.2, 2.05, 0.85, col(0x4a3323, 0.02));
        b.box(w / 2 - 0.6, 1.45, -0.22, w / 2 - 0.2, 2.1, 0.22, col(0x3a3d42, 0.02));
        b.box(w / 2 - 0.7, 2.1, -0.32, w / 2 - 0.1, 2.25, 0.32, col(0x3a3d42, 0.02));
        b.box(w / 2 - 0.05, 0.3, -0.4, w / 2 + 0.2, 0.7, 0.4, col(0x9aa1a8, 0.02));
        b.box(-w / 2 - 0.2, 0.45, -0.1, -w / 2, 0.58, 0.1, col(0x3a3d42, 0.02));
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(sx * (w / 2 - 0.65) - 0.3, 0.0, sz * 0.78 - 0.05, sx * (w / 2 - 0.65) + 0.3, 0.6, sz * 0.78 + 0.05, col(0x3a3d42, 0.02));
        b.box(-w / 2 + 0.25, 1.05, 0.74, -0.35, 1.7, 0.78, col(0xffe9b0, 0.02), { emissive: 0.4 });
      }));
      const np = plate(name, Math.min(1.6, 0.5 + name.length * 0.17), 0.5, { bg: YELLOW, size: 0.27, mono: true, bodyHex: 0x4a3323, parent: g, x: 0.55, y: 0.7, z: 0.72 });
      np.root.rotation.x = -0.08;
      g.add(S.blob(0, 0, w + 0.8, 2.2, 0.5, { parent: null }));
      return mount2(o, { root: g, w, plate: np });
    };

    /** A stake with a short arm to the left: hangers hold a tag. { root, tip } (tip: a group at the arm's end, y = h; hang a tag from it). */
    const hanger = (h = 2.0, o = {}) => {
      const arm = o.arm ?? 0.8;
      const g = grp('hanger');
      g.add(mk((b) => {
        b.box(-0.07, 0, -0.07, 0.07, h, 0.07, col(0x4a3323, 0.02));
        b.box(-arm, h - 0.12, -0.05, 0.07, h, 0.05, col(0x4a3323, 0.02));
        b.box(-arm - 0.04, h - 0.2, -0.09, -arm + 0.1, h - 0.1, 0.09, col(0x9aa1a8, 0.02));
      }, M, false));
      const tip = grp('tip', g);
      tip.position.set(-arm + 0.03, h - 0.12, 0);
      return mount2(o, { root: g, tip });
    };

    // ------------------------------------------------------------------ boxes for clicking
    /** The box of an object (or a Box3, or a () => Box3) in the step group's coordinates, grown by pad metres. */
    const boxOf = (what, pad = 0) => {
      if (typeof what === 'function') return boxOf(what(), pad);
      if (what.isBox3) return what.clone().expandByScalar(pad);
      what.updateWorldMatrix(true, true);
      const b = new THREE.Box3().setFromObject(what);
      const gp = new THREE.Vector3();
      parent.getWorldPosition(gp);
      return b.translate(gp.negate()).expandByScalar(pad);
    };
    /** A clickable spot for the step's spots(): { id, label, box }. The box is read afresh on every call. */
    const hit = (id, labelText, what, pad = 0.1) => ({
      id,
      label: labelText,
      get box() {
        return boxOf(what, pad);
      },
    });

    Object.assign(S, {
      mk, grp, place, mount, box, tween, run, wait, slide, swing, scaleTo, puff, squash, drop, hop, roll, shake, glow,
      label, plate, tag, tile, layout, rail, slots, sign, flipBoard, hangingBoard, egg, nest, tray, plank, crate, basket, bale,
      animal, sheep: (o) => animal('sheep', o), cow: (o) => animal('cow', o), goat: (o) => animal('goat', o), pig: (o) => animal('pig', o),
      hen, crop, pumpkin, fence, gate, flagpole, scale, numberPost, field, trough, wagon, engine, hanger, boxOf, hit,
      get dead() {
        return dead;
      },
      /** Frees everything this scope made and cancels its motions. */
      dispose() {
        dead = true;
        for (const p of [...own.pending]) {
          p.cancel?.();
          done(p, false);
        }
        own.geos.forEach((x) => x.dispose());
        own.mats.forEach((x) => x.dispose());
        own.texs.forEach((x) => x.dispose());
        own.geos.length = own.mats.length = own.texs.length = 0;
        own.halos.length = own.arrows.length = 0;
        scopes.delete(own);
      },
    });
    return S;
  }

  return {
    scope,
    /** Per-frame: the glowing halos pulse and the arrows bob. */
    update(dt, t) {
      const k = 0.5 + 0.5 * Math.sin(t * 3.2);
      const still = reduced();
      for (const own of scopes) {
        for (const h of own.halos) h.material.opacity = still ? 0.8 : 0.62 + 0.3 * k;
        for (const a of own.arrows) {
          const bob = still ? 0 : Math.abs(Math.sin(t * 3.2)) * a.userData.bob;
          const dir = a.userData.rotZ;
          a.position.x = a.userData.x0 - Math.sin(dir) * bob;
          a.position.y = a.userData.y0 + (dir === 0 ? bob : 0);
          a.position.z = a.userData.z0;
        }
      }
    },
    dispose() {
      shared.forEach((x) => x.dispose());
      shared.length = 0;
    },
  };
}
