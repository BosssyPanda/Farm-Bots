// The Signal Deck on the page: the 8 lamp towers' cubes (each its own mesh so it can pop), one mesh for everything else a run changes
// (numerals, counter digits, hex readout, levers, wire, gates, Signal Lamp, truth column), and the halos of the lit lamps. It draws a state
// from deckReadout.mjs: the arrival's picture first, then whatever the stage builds from the engine's reply. D24: new in the game.

import * as THREE from 'three';
import { GeoBuilder } from '../../voxels.mjs';
import { AMBIENT, LAMP_COUNT, lampBoxes, readoutBoxes } from './deckReadout.mjs';

const BLOCK = 0.5;
const TONES = ['off', 'on', 'red'];
/** A lamp rises 0.25 m and drops back in 220 ms when it changes (brief section 2). */
const POP_METRES = 0.25;
const POP_SECONDS = 0.22;

function geometryOf(boxes) {
  const b = new GeoBuilder();
  for (const [x0, y0, z0, x1, y1, z1, colour, emissive] of boxes) b.box(x0, y0, z0, x1, y1, z1, colour, emissive ? { emissive: 1, warm: 1 } : {});
  return b.build();
}

function haloTexture() {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const r = Math.hypot((x + 0.5) / size - 0.5, (y + 0.5) / size - 0.5) * 2;
      data.set([255, 255, 255, Math.round(Math.pow(Math.max(0, 1 - r), 2.2) * 255)], (y * size + x) * 4);
    }
  }
  const t = new THREE.DataTexture(data, size, size);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

export function createDeckView({ scene, materials, tweens, site, anchors }) {
  const root = new THREE.Group();
  root.name = 'signal-deck-readout';
  root.scale.setScalar(BLOCK);
  scene.add(root);
  const deck = { at: site.deck.at, truth: site.deck.truth };

  // the lamp cubes: three geometries per lamp (off, on, red), one mesh each
  const lampGeometry = Array.from({ length: LAMP_COUNT }, (_, i) => Object.fromEntries(TONES.map((tone) => [tone, geometryOf(lampBoxes(deck.at, i, tone))])));
  const lamps = lampGeometry.map((geometries, i) => {
    const mesh = new THREE.Mesh(geometries.off, materials.block);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = `deck-lamp-${i}`;
    root.add(mesh);
    return { mesh, tone: 'off', pop: { y: 0 }, geometries };
  });

  // the rest of the readout: one mesh, rebuilt when the state changes
  const readout = new THREE.Mesh(new THREE.BufferGeometry(), materials.block);
  readout.castShadow = true;
  readout.receiveShadow = true;
  readout.name = 'deck-readout';
  root.add(readout);

  // halos (metres): one per lamp tower, one for the Signal Lamp
  const glowTex = haloTexture();
  const halos = [];
  const addHalo = (pos, size, colour, strength) => {
    const mat = new THREE.SpriteMaterial({ map: glowTex, color: colour, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false });
    const sprite = new THREE.Sprite(mat);
    sprite.position.copy(pos);
    sprite.scale.setScalar(size);
    sprite.renderOrder = 5;
    sprite.userData.noPick = true;
    scene.add(sprite);
    const halo = { sprite, mat, strength, target: 0, level: 0 };
    halos.push(halo);
    return halo;
  };
  const lampHalos = [];
  for (let i = 0; i < LAMP_COUNT; i++) {
    const a = anchors[`deck_lamp${i}`];
    lampHalos.push(addHalo(new THREE.Vector3(a[0] * BLOCK, (a[1] - 1.5) * BLOCK, a[2] * BLOCK), 2.4, 0xffd98a, 0.55));
  }
  const sl = anchors.deck_signalLamp;
  const signalHalo = addHalo(new THREE.Vector3(sl[0] * BLOCK, sl[1] * BLOCK, sl[2] * BLOCK), 4.2, 0xffe3a0, 0.6);

  let state = AMBIENT;
  let envLamp = 1;
  let reduced = false;

  function drawReadout() {
    const geometry = geometryOf(readoutBoxes(state, deck));
    readout.geometry.dispose();
    readout.geometry = geometry;
  }

  function paintLamp(i, tone, animate) {
    const lamp = lamps[i];
    const changed = lamp.tone !== tone;
    lamp.tone = tone;
    lamp.mesh.geometry = lamp.geometries[tone];
    lampHalos[i].target = tone === 'off' ? 0 : 1;
    lampHalos[i].sprite.material.color.setHex(tone === 'red' ? 0xff6a5a : 0xffd98a);
    if (changed && animate && !reduced) {
      lamp.pop.y = 0;
      tweens.to(lamp.pop, { y: POP_METRES / BLOCK }, { duration: POP_SECONDS / 2, ease: (u) => 1 - (1 - u) * (1 - u) });
      tweens.to(lamp.pop, { y: 0 }, { duration: POP_SECONDS / 2, delay: POP_SECONDS / 2, ease: (u) => u * u });
    }
  }

  /** Shows a state at once (the lamps pop when they change and motion is allowed). */
  function set(next, animate = true) {
    state = next;
    state.lamps.forEach((tone, i) => paintLamp(i, tone, animate));
    signalHalo.target = state.signal === 'on' ? 1 : 0;
    drawReadout();
  }

  /** One lamp's tone alone (the stage's carries and the count-up); the numerals follow with the readout. */
  function setLamps(tones, animate = true) {
    set({ ...state, lamps: tones }, animate);
  }

  set(AMBIENT, false);
  for (const h of halos) h.level = h.target; // the arrival's picture starts lit

  return {
    root,
    set,
    setLamps,
    get state() {
      return state;
    },
    reduced(value) {
      reduced = value;
    },
    /** The light of the day the lamps shine in (the sample's halo law). */
    light(value) {
      envLamp = value;
    },
    update(dt, t) {
      for (const lamp of lamps) lamp.mesh.position.y = lamp.pop.y;
      for (const h of halos) {
        h.level += (h.target - h.level) * Math.min(1, dt * 12);
        const flick = 0.92 + 0.08 * Math.sin(t * 5.3 + h.sprite.position.x * 3.1);
        h.mat.opacity = Math.min(1, envLamp * h.strength * h.level * (reduced ? 1 : flick));
      }
    },
    dispose() {
      readout.geometry.dispose();
      for (const lamp of lamps) for (const g of Object.values(lamp.geometries)) g.dispose();
      for (const h of halos) {
        h.sprite.removeFromParent();
        h.mat.dispose();
      }
      glowTex.dispose();
      root.removeFromParent();
    },
  };
}
