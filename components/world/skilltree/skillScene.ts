/**
 * The skill tree's live scene (the owner's pick of 23 Dec 2026, "The growing tree"): one big block tree on its own small sky island in the
 * game's golden evening, 1 branch for each island, and a marker on it for every topic. The camera shows 1 branch at a time and flies
 * round the trunk to the next. Bossy hovers beside the next bud, in the scene's light, and wears his skin.
 *
 * Loaded on its own by the /skills screen (nothing static imports this file). It draws through the game's post stack and quality tiers
 * like the title scene, and the loop stops while the tab is hidden. The tree is built on the page's thread in about half a second.
 */
import {
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  PCFShadowMap,
  PerspectiveCamera,
  Quaternion,
  Scene,
  Vector3,
  WebGLRenderer,
  type BufferGeometry,
  type Material,
} from "three";
import { createBossy, type Bossy } from "@/components/world/blocky/bossy.mjs";
import { createMaterials, type BlockyMaterials } from "@/components/world/blocky/materials.mjs";
import { createSky, type Sky } from "@/components/world/blocky/sky.mjs";
import { Particles, srgb } from "@/components/world/blocky/shared/fx.mjs";
import { Tweens, clamp, ease, mulberry32 } from "@/components/world/blocky/shared/util.mjs";
import { toGeometry } from "@/components/world/blocky/voxels.mjs";
import { buildSkillTree, type BuiltTree } from "@/components/world/blocky/skilltree/build.mjs";
import { branchView, screenOf, type BranchView } from "@/components/world/blocky/skilltree/frame.mjs";
import { markerArrays } from "@/components/world/blocky/skilltree/markers.mjs";
import { createBlockyComposer, type BlockyComposer } from "@/components/world/host/blockyComposer";
import { BLOCKY_CANVAS } from "@/components/world/host/blockyCanvas";
import { createBlockyEnv, type BlockyEnv } from "@/components/world/host/blockyEnv";
import { createBeatHandler, createFrameWatch, type FrameWatch } from "@/components/world/host/qualityWatch";
import { settingsFor, type RenderSettings } from "@/components/world/host/qualitySettings";
import { lowerDetectedTier, selectEffectiveTier, useQualityStore } from "@/lib/stores/quality";
import type { Bloom, TopicState } from "@/lib/ui/skillTree";

const BLOCK = 0.5;
const MAX_STEP_SECONDS = 0.05;
export const FLIGHT_SECONDS = 1.5;
/** The most the moment of new blossoms takes in all. */
export const BLOOM_SECONDS = 3;
const KINDS = ["blossom", "apple", "next", "bud", "woodBud"] as const;
type Kind = (typeof KINDS)[number];
const SKY_ORDER = ["golden", "dusk", "night", "day"] as const;

export interface BranchLook {
  readonly open: boolean;
  readonly states: readonly TopicState[];
}

/** Where a branch's markers are in the window, in CSS pixels from its top left, for the name tags. */
export interface BranchLayout {
  readonly branch: number;
  readonly width: number;
  readonly height: number;
  /** How many pixels one block of the tree is across at the branch (the marker sizes follow). */
  readonly blockPx: number;
  readonly points: ReadonlyArray<{ readonly k: number; readonly x: number; readonly y: number }>;
}

export interface SkillSceneOptions {
  readonly canvas: HTMLCanvasElement;
  readonly counts: readonly number[];
  readonly looks: readonly BranchLook[];
  /** The branch to open on. */
  readonly branch: number;
  /** Motion turned down: no flight, no petals, no breathing, no blooming animation. */
  readonly reduced: boolean;
  /** Called after each arrival and each resize with the markers' places, and with null as a flight starts. */
  readonly onLayout: (layout: BranchLayout | null) => void;
  /** A bloom opened (for the soft sound). */
  readonly onBloom: (bloom: Bloom) => void;
  readonly onFailed: (reason: string) => void;
}

export interface SkillScene {
  readonly branch: number;
  setLooks(looks: readonly BranchLook[]): void;
  goTo(branch: number, instant?: boolean): void;
  /** The blossoms and apples that are new: each stays in its old shape until the player is on its branch, then opens, one after the other. */
  queueBlooms(blooms: readonly Bloom[]): void;
  /** A topic under the pointer or in focus (null: none). */
  highlight(branch: number, k: number | null): void;
  /** Draws one frame now, after moving the world on by `seconds` (the picture tool). */
  frame(seconds?: number): void;
  /** Stops the loop so `frame` steps the world by hand (the picture tool). */
  hold(): void;
  /** What the last frame drew (shadow pass and post stack included) and what `frames` more cost each, for the speed numbers. */
  stats(frames?: number): { readonly calls: number; readonly triangles: number; readonly msPerFrame: number };
  dispose(): void;
}

interface TopicSlot {
  readonly branch: number;
  readonly k: number;
  readonly at: Vector3;
  readonly yaw: number;
  kind: Kind;
  /** Scale of the shape on show (0 to 1) and of the one that grows in to replace it. */
  scale: number;
  incoming: Kind | null;
  incomingScale: number;
  hot: number;
  opening: boolean;
}

function disposeMaterial(material: Material | Material[]): void {
  for (const one of Array.isArray(material) ? material : [material]) one.dispose();
}

function kindOf(look: BranchLook, state: TopicState): Kind {
  if (!look.open) return "woodBud";
  if (state === "mastered") return "apple";
  if (state === "passed") return "blossom";
  if (state === "next") return "next";
  return "bud";
}

export function mountSkillScene(options: SkillSceneOptions): SkillScene {
  const { canvas, counts } = options;
  const built: BuiltTree = buildSkillTree({ counts });
  const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", stencil: false });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.info.autoReset = false;
  const scene = new Scene();
  const camera = new PerspectiveCamera(BLOCKY_CANVAS.fov, 1.6, BLOCKY_CANVAS.near, BLOCKY_CANVAS.far);
  const tweens = new Tweens();
  const materials: BlockyMaterials = createMaterials();
  const env: BlockyEnv = createBlockyEnv(scene, renderer, tweens, "golden", SKY_ORDER);
  env.setPreset("golden", true);
  env.apply(0, 0);

  // ---- the tree: wood and island, and each branch's leaves, scaled from blocks to metres ----
  const tree = new Group();
  tree.scale.setScalar(BLOCK);
  scene.add(tree);
  const owned: BufferGeometry[] = [];
  const keep = <T extends BufferGeometry>(geometry: T): T => {
    owned.push(geometry);
    return geometry;
  };
  const wood = new Mesh(keep(toGeometry(built.base)), materials.block);
  wood.castShadow = true;
  wood.receiveShadow = true;
  tree.add(wood);
  const leaves = built.foliage.map((arrays) => {
    const mesh = new Mesh(keep(toGeometry(arrays)), materials.block);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    tree.add(mesh);
    return mesh;
  });
  const sky: Sky = createSky(scene, 77);
  sky.apply(env.env);

  // ---- the markers: one instanced mesh for each shape ----
  const arrays = markerArrays();
  const meshes = {} as Record<Kind | "ring", InstancedMesh>;
  const capacity = counts.reduce((sum, n) => sum + n, 0) + 4;
  for (const kind of [...KINDS, "ring"] as const) {
    const material = kind === "ring" ? materials.block : materials.block;
    const mesh = new InstancedMesh(keep(toGeometry(arrays[kind])), material, capacity);
    mesh.castShadow = kind !== "ring";
    mesh.receiveShadow = kind !== "ring";
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.userData.noPick = true;
    tree.add(mesh);
    meshes[kind] = mesh;
  }
  const slots: TopicSlot[] = [];
  const bySlot: TopicSlot[][] = counts.map(() => []);
  built.anchors.branches.forEach((branch) => {
    const yaw = Math.atan2(-branch.dz, branch.dx);
    branch.topics.forEach((at, k) => {
      const slot: TopicSlot = { branch: branch.index, k, at: new Vector3(at[0], at[1], at[2]), yaw, kind: "bud", scale: 1, incoming: null, incomingScale: 0, hot: 0, opening: false };
      slots.push(slot);
      bySlot[branch.index]?.push(slot);
    });
  });
  let looks: readonly BranchLook[] = options.looks;
  const heldBack = new Map<string, Kind>();
  function applyLooks(): void {
    for (const slot of slots) {
      const look = looks[slot.branch];
      if (look === undefined) continue;
      const wanted = kindOf(look, look.states[slot.k] ?? "todo");
      const held = heldBack.get(`${slot.branch}:${slot.k}`);
      const kind = held ?? wanted;
      if (slot.kind !== kind && !slot.opening) {
        slot.kind = kind;
        slot.scale = 1;
        slot.incoming = null;
      }
    }
    for (let i = 0; i < leaves.length; i += 1) {
      const leaf = leaves[i];
      if (leaf !== undefined) leaf.visible = looks[i]?.open === true;
    }
  }

  const matrix = new Matrix4();
  const quat = new Quaternion();
  const up = new Vector3(0, 1, 0);
  const pos = new Vector3();
  const scl = new Vector3();
  const counters: Record<Kind | "ring", number> = { blossom: 0, apple: 0, next: 0, bud: 0, woodBud: 0, ring: 0 };
  function put(kind: Kind | "ring", slot: TopicSlot, scale: number, bob = 0): void {
    if (scale <= 0.001) return;
    const mesh = meshes[kind];
    const index = counters[kind];
    counters[kind] = index + 1;
    quat.setFromAxisAngle(up, slot.yaw);
    pos.copy(slot.at);
    pos.y += bob;
    scl.setScalar(scale * (1 + slot.hot * 0.14));
    matrix.compose(pos, quat, scl);
    mesh.setMatrixAt(index, matrix);
  }
  let breath = 0;
  function writeMarkers(): void {
    for (const kind of Object.keys(counters) as Array<Kind | "ring">) counters[kind] = 0;
    for (const slot of slots) {
      // only the branch on show has the glowing bud; seen from another branch it is a plain bud
      const glowing = slot.kind === "next" && slot.branch === current;
      put(slot.kind === "next" && !glowing ? "bud" : slot.kind, slot, slot.scale, glowing ? Math.sin(breath * 2) * 0.12 : 0);
      if (glowing) put("ring", slot, 0.85 + 0.15 * (0.5 + 0.5 * Math.sin(breath * 2.4)));
      if (slot.incoming !== null) put(slot.incoming, slot, slot.incomingScale);
    }
    for (const kind of Object.keys(counters) as Array<Kind | "ring">) {
      const mesh = meshes[kind];
      mesh.count = counters[kind];
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  // ---- Bossy, beside the next bud ----
  const pools = { glow: new Particles(scene, 600, { glow: true }), petals: new Particles(scene, 120) };
  const bossy: Bossy = createBossy({ scene, materials, tweens, pools: { glow: pools.glow }, start: [4, 0, 8], reducedMotion: options.reduced });
  bossy.root.scale.setScalar(1.15);
  // the rotors' blur is too faint to throw a shadow: 4 draw calls fewer in the shadow pass (tilt.children = [body, armL, armR, head, rotor x 4])
  bossy.root.children[0]?.children.slice(4).forEach((rotor) => rotor.traverse((object) => (object.castShadow = false)));
  // He hovers at the branch's free end, past the last topic, a little below the branch, never over a marker or a tag.
  let faceYaw = 0;
  function parkBossy(branch: number, instant: boolean): void {
    const f = built.anchors.branches[branch];
    if (f === undefined) return;
    const view = branchView(branch, counts, aspect, size.height);
    const gx = f.tip[0] + view.right[0] * 7 + view.toCam[0] * 4;
    const gz = f.tip[2] + view.right[2] * 7 + view.toCam[2] * 4;
    bossy.state.baseY = (f.tip[1] - 5) * BLOCK;
    faceYaw = Math.atan2(view.toCam[0], view.toCam[2]);
    bossy.face(faceYaw);
    if (instant || options.reduced) bossy.place(gx * BLOCK, gz * BLOCK);
    else bossy.moveTo(gx * BLOCK, gz * BLOCK, FLIGHT_SECONDS, ease.inOutSine);
  }

  // ---- camera: sideways on a branch, flying round the trunk to the next ----
  let aspect = 1.6;
  let size = { width: 1, height: 1 };
  const eye = new Vector3();
  const aim = new Vector3();
  interface Pose {
    readonly angle: number;
    readonly radius: number;
    readonly y: number;
    readonly tx: number;
    readonly ty: number;
    readonly tz: number;
  }
  const poseOf = (view: BranchView): Pose => ({
    angle: Math.atan2(view.position[2], view.position[0]),
    radius: Math.hypot(view.position[0], view.position[2]),
    y: view.position[1],
    tx: view.target[0],
    ty: view.target[1],
    tz: view.target[2],
  });
  let current = clamp(options.branch, 0, counts.length - 1);
  let from: Pose = poseOf(branchView(current, counts, aspect, size.height));
  let to: Pose = from;
  let flight = 1;
  let layoutDue = true;
  function placeCamera(): void {
    const t = ease.inOutCubic(clamp(flight, 0, 1));
    let da = to.angle - from.angle;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    const angle = from.angle + da * t;
    const radius = from.radius + (to.radius - from.radius) * t;
    eye.set(Math.cos(angle) * radius, from.y + (to.y - from.y) * t, Math.sin(angle) * radius);
    aim.set(from.tx + (to.tx - from.tx) * t, from.ty + (to.ty - from.ty) * t, from.tz + (to.tz - from.tz) * t);
    camera.position.copy(eye).multiplyScalar(BLOCK);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    camera.lookAt(aim.clone().multiplyScalar(BLOCK));
  }
  function emitLayout(): void {
    const view = branchView(current, counts, aspect, size.height);
    const points = (bySlot[current] ?? []).map((slot) => {
      const s = screenOf(view, aspect, [slot.at.x, slot.at.y, slot.at.z]);
      return { k: slot.k, x: s.x * size.width, y: s.y * size.height };
    });
    const first = bySlot[current]?.[0];
    let blockPx = 20;
    if (first !== undefined) {
      const a = screenOf(view, aspect, [first.at.x, first.at.y, first.at.z]);
      const b = screenOf(view, aspect, [first.at.x + view.right[0], first.at.y, first.at.z + view.right[2]]);
      blockPx = Math.abs(b.x - a.x) * size.width;
    }
    options.onLayout({ branch: current, width: size.width, height: size.height, blockPx, points });
  }

  // ---- the moment: new blossoms open one after the other, at most BLOOM_SECONDS in all, on the branch the player looks at ----
  const pending = new Map<number, Bloom[]>();
  const moment: { armed: boolean; queue: Bloom[]; t: number; step: number; next: number } = { armed: false, queue: [], t: 0, step: 0.8, next: 0 };
  const GROW = 0.5;
  function startMoment(): void {
    if (moment.queue.length > 0 || flight < 1) return;
    const list = pending.get(current);
    if (list === undefined || list.length === 0) return;
    pending.delete(current);
    moment.queue = list;
    moment.t = -0.35;
    moment.next = 0;
    moment.step = options.reduced ? 0 : Math.min(0.8, (BLOOM_SECONDS - 0.35 - GROW) / Math.max(1, list.length));
  }
  function advanceMoment(dt: number): void {
    if (!moment.armed) return;
    startMoment();
    if (moment.queue.length === 0) return;
    moment.t += dt;
    while (moment.next < moment.queue.length && moment.t >= moment.next * moment.step) {
      const bloom = moment.queue[moment.next];
      moment.next += 1;
      if (bloom === undefined) continue;
      const slot = bySlot[bloom.branch]?.[bloom.k];
      if (slot === undefined) continue;
      heldBack.delete(`${bloom.branch}:${bloom.k}`);
      // the shape on show shrinks away while the new one grows in; a topic that goes straight to gold passes through its blossom
      slot.incoming = bloom.to === "apple" ? "apple" : "blossom";
      slot.incomingScale = 0;
      slot.scale = 1;
      slot.opening = true;
      options.onBloom(bloom);
    }
    if (moment.next >= moment.queue.length && moment.t >= (moment.queue.length - 1) * moment.step + GROW + 0.05) moment.queue = [];
  }

  // ---- quality, size, loop ----
  let settings: RenderSettings = settingsFor(selectEffectiveTier(useQualityStore.getState()));
  let composer: BlockyComposer | null = null;
  let shadowsDue = true;
  function applySettings(): void {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, settings.maxDpr));
    env.setShadowSize(settings.shadowSize);
    composer?.dispose();
    composer = createBlockyComposer(renderer, scene, camera, { bloomLevels: settings.bloomLevels, fxaa: settings.fxaa });
    composer.setSize(size.width, size.height);
    shadowsDue = true;
  }
  function resize(): void {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    size = { width, height };
    aspect = width / height;
    renderer.setSize(width, height, false);
    composer?.setSize(width, height);
    from = to = poseOf(branchView(current, counts, aspect, size.height));
    flight = 1;
    layoutDue = true;
    shadowsDue = true;
  }

  const rnd = mulberry32(4242);
  const petal = srgb(0xf4b6c8);
  let clock = 0;
  let petalTimer = 0;
  function advance(dt: number): void {
    clock += dt;
    breath += options.reduced ? 0 : dt;
    tweens.update(dt);
    env.apply(clock, dt);
    sky.update(clock, renderer.getPixelRatio());
    materials.shared.uTime.value = clock;
    materials.shared.uBlockGain.value = env.env.lamps;
    materials.shared.uEmissiveGain.value = env.env.emissive;
    // the leaves breathe a little
    leaves.forEach((leaf, i) => {
      if (options.reduced) return;
      leaf.position.y = Math.sin(clock * 0.8 + i * 1.3) * 0.05;
      leaf.rotation.y = Math.sin(clock * 0.5 + i) * 0.0025;
    });
    if (flight < 1) {
      flight = Math.min(1, flight + dt / FLIGHT_SECONDS);
      if (flight >= 1) {
        layoutDue = true;
      }
    }
    placeCamera();
    for (const slot of slots) {
      const target = slot.hot > 0.5 ? 1 : 0;
      slot.hot += (target - slot.hot) * Math.min(1, dt * 12);
      if (slot.incoming !== null) {
        slot.incomingScale = Math.min(1, slot.incomingScale + dt / GROW);
        slot.scale = Math.max(0, slot.scale - dt / (GROW * 0.8));
        if (slot.incomingScale >= 1 && slot.incoming !== null) {
          slot.kind = slot.incoming;
          slot.scale = 1;
          slot.incoming = null;
          slot.opening = false;
        }
      }
    }
    advanceMoment(dt);
    writeMarkers();
    // petals fall from the blossoms of the branch on show
    petalTimer -= dt;
    if (!options.reduced && petalTimer <= 0 && flight >= 1) {
      petalTimer = 0.5 + rnd() * 0.7;
      const blossoms = (bySlot[current] ?? []).filter((slot) => slot.kind === "blossom");
      const pick = blossoms[Math.floor(rnd() * blossoms.length)];
      if (pick !== undefined) {
        pools.petals.spawn({ x: pick.at.x * BLOCK + (rnd() - 0.5), y: pick.at.y * BLOCK, z: pick.at.z * BLOCK + (rnd() - 0.5), vx: (rnd() - 0.5) * 0.6, vy: 0.1, vz: (rnd() - 0.5) * 0.6, life: 4.5, size: 0.16, endSize: 0.1, gravity: 0.5, drag: 0.5, spin: 2, color: petal });
      }
    }
    // he keeps facing the camera of this branch: standing still would turn him back to the south after 0.7 s
    bossy.state.idle = 0;
    bossy.state.yawGoal = faceYaw;
    bossy.update(dt, clock);
    for (const pool of Object.values(pools)) pool.update(dt);
    if (layoutDue && flight >= 1) {
      layoutDue = false;
      emitLayout();
    }
  }

  function render(shadows: boolean): void {
    if (composer === null) return;
    renderer.shadowMap.needsUpdate = shadows || shadowsDue;
    shadowsDue = false;
    renderer.info.reset();
    composer.applyNight(env.env.night);
    composer.render(1 / 60);
  }

  resize();
  applySettings();
  applyLooks();
  parkBossy(current, true);
  placeCamera();
  advance(0);
  for (let i = 0; i < 20; i += 1) advance(1 / 30);
  render(true);

  const watch: FrameWatch = createFrameWatch();
  watch.restart(performance.now());
  const beat = createBeatHandler(watch, {
    visible: () => document.visibilityState === "visible",
    calm: () => flight >= 1,
    lower: () => {
      lowerDetectedTier();
    },
  });
  const unsubscribeQuality = useQualityStore.subscribe((next, previous) => {
    const was = selectEffectiveTier(previous);
    const now = selectEffectiveTier(next);
    if (was === now) return;
    settings = settingsFor(now);
    applySettings();
    watch.restart(performance.now());
  });
  let frame = 0;
  let last = 0;
  let count = 0;
  let disposed = false;
  let lost = false;
  const loop = (now: number): void => {
    frame = requestAnimationFrame(loop);
    const dt = clamp((now - last) / 1000, 0, MAX_STEP_SECONDS);
    last = now;
    advance(dt);
    count += 1;
    render(count % settings.shadowEvery === 0);
    beat(true, now);
  };
  const start = (): void => {
    if (disposed || lost || frame !== 0) return;
    last = performance.now();
    frame = requestAnimationFrame(loop);
  };
  const stop = (): void => {
    if (frame !== 0) cancelAnimationFrame(frame);
    frame = 0;
    watch.interrupt();
  };
  const onVisibility = (): void => (document.visibilityState === "visible" ? start() : stop());
  const onLost = (event: Event): void => {
    event.preventDefault();
    lost = true;
    stop();
    options.onFailed("the graphics context was lost");
  };
  document.addEventListener("visibilitychange", onVisibility);
  canvas.addEventListener("webglcontextlost", onLost);
  const observer = new ResizeObserver(() => resize());
  observer.observe(canvas);
  if (document.visibilityState === "visible") start();

  return {
    get branch() {
      return current;
    },
    setLooks(next) {
      looks = next;
      applyLooks();
    },
    goTo(branch, instant = false) {
      const target = clamp(branch, 0, counts.length - 1);
      if (target === current && flight >= 1) return;
      from = flight >= 1 ? to : poseAt();
      current = target;
      to = poseOf(branchView(target, counts, aspect, size.height));
      options.onLayout(null);
      if (instant || options.reduced) {
        from = to;
        flight = 1;
        layoutDue = true;
      } else {
        flight = 0;
      }
      parkBossy(target, instant || options.reduced === true);
    },
    queueBlooms(blooms) {
      for (const bloom of blooms) {
        const key = `${bloom.branch}:${bloom.k}`;
        if (!heldBack.has(key)) heldBack.set(key, "bud");
        const list = pending.get(bloom.branch) ?? [];
        list.push(bloom);
        pending.set(bloom.branch, list);
      }
      applyLooks();
      moment.armed = true;
    },
    highlight(branch, k) {
      for (const slot of slots) if (slot.branch === branch) slot.hot = slot.k === k ? 1 : 0;
      for (const slot of slots) if (slot.branch !== branch) slot.hot = 0;
    },
    hold() {
      stop();
    },
    stats(frames = 0) {
      let msPerFrame = 0;
      render(true);
      const calls = renderer.info.render.calls;
      const triangles = renderer.info.render.triangles;
      if (frames > 0) {
        const gl = renderer.getContext();
        const pixel = new Uint8Array(4);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        const started = performance.now();
        for (let i = 0; i < frames; i += 1) {
          advance(1 / 60);
          render(i % settings.shadowEvery === 0);
        }
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        msPerFrame = (performance.now() - started) / frames;
      }
      return { calls, triangles, msPerFrame };
    },
    frame(seconds = 0) {
      if (seconds > 0) advance(seconds);
      render(true);
    },
    dispose() {
      disposed = true;
      stop();
      observer.disconnect();
      unsubscribeQuality();
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("webglcontextlost", onLost);
      composer?.dispose();
      env.dispose();
      for (const geometry of owned) geometry.dispose();
      scene.traverse((object) => {
        const mesh = object as Mesh;
        if (mesh.material !== undefined) disposeMaterial(mesh.material);
      });
      materials.block.dispose();
      materials.glass.dispose();
      materials.bit.dispose();
      materials.water.dispose();
      renderer.dispose();
    },
  };

  function poseAt(): Pose {
    const t = ease.inOutCubic(clamp(flight, 0, 1));
    let da = to.angle - from.angle;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    return {
      angle: from.angle + da * t,
      radius: from.radius + (to.radius - from.radius) * t,
      y: from.y + (to.y - from.y) * t,
      tx: from.tx + (to.tx - from.tx) * t,
      ty: from.ty + (to.ty - from.ty) * t,
      tz: from.tz + (to.tz - from.tz) * t,
    };
  }
}
