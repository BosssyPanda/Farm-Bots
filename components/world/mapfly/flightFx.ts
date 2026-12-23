/**
 * What makes a flight look fast: big block clouds that rush past on every side and stretch with the speed, thin wind
 * lines, and a shell of cloud colour round the camera that hides the sky behind the fog while the swap of the worlds
 * happens inside it. All real block geometry (boxes), made once per map and moved from one island's scene to the next.
 */
import {
  BackSide,
  BoxGeometry,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  ShaderMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
  type Scene,
} from "three";
import { mulberry32 } from "@/components/world/blocky/shared/util.mjs";
import { clamp, type CamPose } from "./camPose";

const CLUSTERS = 64;
const BOXES_PER_CLUSTER = 7;
const LINES = 34;
const GIANTS = 4;
const FOAM = 500;
const SKY_RADIUS = 700;
/** Cloud clusters are met this far ahead of the camera at the nearest and (while the way is open) the farthest, in metres. */
const SPAWN = Object.freeze({ nearest: 55, farthest: 420, lateralMin: 15, lateralMax: 75, behind: 30 });
const SHELL_RADIUS = 170;

interface Cluster {
  readonly pos: Vector3;
  yaw: number;
  size: number;
  scale: number;
  boxes: Array<{ ox: number; oy: number; oz: number; sx: number; sy: number; sz: number }>;
  alive: boolean;
}

export interface FlightFxState {
  /** The camera now: where the clouds are met and the lines drawn. */
  readonly camera: CamPose;
  readonly forward: Vector3;
  readonly speed: number;
  /** How far ahead new clouds may appear; below the nearest, none do and the ones that pass are put away. */
  readonly spawnMax: number;
  /** 0 to 1: how much of the screen the cloud colour covers. */
  readonly cover: number;
  readonly coverColor: Color;
  /** 0 to 1: how much of every cloud's size is left (the clouds dissolve as the island comes out of them). */
  readonly size: number;
  /** The flight's own sky, in full colour (old island's, then gold-white, then the new one's), and how much of the real sky it replaces. */
  readonly skyTop: Color;
  readonly skyHorizon: Color;
  readonly sky: number;
  /** 0 to 1: the warm glow at the vanishing point. */
  readonly glow: number;
  /** The glow's colour (default warm gold); a night island's arrival uses a cool moon tone. */
  readonly glowColor?: Color;
  /** "out" or "in": the half of the flight (each half has its own few big clouds that pass very close). */
  readonly half: "out" | "in";
  /** The flight lets a few very big clouds pass close. */
  readonly giants: boolean;
  /** 0 to 1: the foam of the waterfall fills the picture. */
  readonly foam: number;
}

export interface FlightFx {
  readonly root: Group;
  /** Puts the effects into this scene (and takes them out of the one before). */
  attach(scene: Scene): void;
  detach(): void;
  /** `fresh`: every cloud is dealt again in front of the camera (a new stretch of sky). */
  update(dt: number, state: FlightFxState, fresh?: boolean): void;
  /** Hides everything (no flight on). */
  hide(): void;
  dispose(): void;
}

const MATRIX = new Matrix4();
const QUAT = new Quaternion();
const POS = new Vector3();
const SCALE = new Vector3();
const RIGHT = new Vector3();
const UPV = new Vector3();
const AXIS_Y = new Vector3(0, 1, 0);

const GOLD_GLOW = new Color(1.0, 0.82, 0.5);
const WHITE = new Color(1, 1, 1);
/** How far the clouds' own glow (the hour's horizon colour) is lightened toward white, so the shaded faces read as soft light grey or pink, never brown. */
const SOFT_UNDERSIDE = 0.55;

export function createFlightFx(seed = 4242): FlightFx {
  const rnd = mulberry32(seed);
  const root = new Group();
  root.name = "flight-fx";
  const unit = new BoxGeometry(1, 1, 1);

  // ---- clouds
  const cloudMaterial = new MeshLambertMaterial({ color: 0xffffff, emissive: new Color(0x444444) });
  const clouds = new InstancedMesh(unit, cloudMaterial, CLUSTERS * BOXES_PER_CLUSTER);
  clouds.frustumCulled = false;
  clouds.castShadow = false;
  clouds.receiveShadow = false;
  clouds.userData.noPick = true;
  clouds.count = CLUSTERS * BOXES_PER_CLUSTER;
  const cluster: Cluster[] = [];
  for (let i = 0; i < CLUSTERS; i += 1) cluster.push({ pos: new Vector3(0, -9999, 0), yaw: 0, size: 1, scale: 0, boxes: [], alive: false });

  function shape(c: Cluster): void {
    const size = 4 + rnd() * 9;
    c.size = size;
    c.boxes = [];
    const humps = 2 + Math.floor(rnd() * 3);
    for (let h = 0; h < humps; h += 1) {
      const w = size * (0.5 + rnd() * 0.5);
      const hh = size * (0.32 + rnd() * 0.4);
      c.boxes.push({ ox: (h - (humps - 1) / 2) * size * 0.55 + (rnd() - 0.5) * 2, oy: hh / 2, oz: (rnd() - 0.5) * size * 0.35, sx: w, sy: hh, sz: w * (0.7 + rnd() * 0.5) });
    }
    // The flat belly: one wide, low block under the humps.
    c.boxes.push({ ox: 0, oy: -size * 0.04, oz: 0, sx: size * (0.6 + 0.4 * humps * 0.55), sy: size * 0.22, sz: size * 0.8 });
  }

  function place(c: Cluster, state: FlightFxState, ahead: number): void {
    const angle = rnd() * Math.PI * 2;
    const lateral = SPAWN.lateralMin + rnd() * (SPAWN.lateralMax - SPAWN.lateralMin);
    RIGHT.set(1, 0, 0).applyQuaternion(state.camera.quat);
    UPV.set(0, 1, 0).applyQuaternion(state.camera.quat);
    c.pos.copy(state.camera.pos).addScaledVector(state.forward, ahead).addScaledVector(RIGHT, Math.cos(angle) * lateral).addScaledVector(UPV, Math.sin(angle) * lateral * 0.8);
    c.yaw = Math.atan2(state.forward.x, state.forward.z);
    c.scale = 1;
    c.alive = true;
    shape(c);
  }

  function writeCluster(index: number, c: Cluster, stretch: number, size: number): void {
    QUAT.setFromAxisAngle(AXIS_Y, c.yaw);
    for (let b = 0; b < BOXES_PER_CLUSTER; b += 1) {
      const box = c.boxes[b];
      if (box === undefined || !c.alive || c.scale <= 0.001) {
        MATRIX.makeScale(0, 0, 0);
      } else {
        POS.set(box.ox * c.scale * size, box.oy * c.scale * size, box.oz * c.scale * size * stretch).applyQuaternion(QUAT).add(c.pos);
        SCALE.set(box.sx * c.scale * size, box.sy * c.scale * size, box.sz * c.scale * size * stretch);
        MATRIX.compose(POS, QUAT, SCALE);
      }
      clouds.setMatrixAt(index * BOXES_PER_CLUSTER + b, MATRIX);
    }
  }

  // ---- the few very big clouds that pass close to the camera, with their own light and shadow sides
  const giantMaterial = new MeshLambertMaterial({ color: 0xffffff, emissive: new Color(0x4a4650) });
  const giantMesh = new InstancedMesh(unit, giantMaterial, GIANTS * BOXES_PER_CLUSTER);
  giantMesh.frustumCulled = false;
  giantMesh.userData.noPick = true;
  const giant: Cluster[] = [];
  for (let i = 0; i < GIANTS; i += 1) giant.push({ pos: new Vector3(0, -9999, 0), yaw: 0, size: 1, scale: 0, boxes: [], alive: false });
  let giantBudget = 0;
  let giantWait = 0;
  let giantSide = 1;
  let half: "out" | "in" = "out";

  function writeGiant(index: number, c: Cluster, stretch: number, size: number): void {
    QUAT.setFromAxisAngle(AXIS_Y, c.yaw);
    for (let b = 0; b < BOXES_PER_CLUSTER; b += 1) {
      const box = c.boxes[b];
      if (box === undefined || !c.alive || size <= 0.01) {
        MATRIX.makeScale(0, 0, 0);
      } else {
        POS.set(box.ox, box.oy, box.oz * stretch).applyQuaternion(QUAT).add(c.pos);
        SCALE.set(box.sx * size, box.sy * size, box.sz * stretch * size);
        MATRIX.compose(POS, QUAT, SCALE);
      }
      giantMesh.setMatrixAt(index * BOXES_PER_CLUSTER + b, MATRIX);
    }
  }

  // ---- the flight's sky: a gradient sphere behind everything, with the warm glow at the vanishing point
  const skyMaterial = new ShaderMaterial({
    uniforms: {
      uTop: { value: new Color() },
      uHorizon: { value: new Color() },
      uGlowDir: { value: new Vector3(0, 0, -1) },
      uGlow: { value: 0 },
      uGlowColor: { value: new Color(1.0, 0.82, 0.5) },
      uOpacity: { value: 0 },
    },
    vertexShader: "varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader:
      "uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uGlowDir; uniform float uGlow; uniform vec3 uGlowColor; uniform float uOpacity; varying vec3 vDir;" +
      "void main() { vec3 d = normalize(vDir); float t = smoothstep(-0.15, 0.7, d.y); vec3 col = mix(uHorizon, uTop, t);" +
      " float g = max(dot(d, normalize(uGlowDir)), 0.0); float glow = pow(g, 50.0) * 1.8 + pow(g, 8.0) * 0.9 + pow(g, 2.0) * 0.22;" +
      " col += uGlowColor * glow * uGlow; gl_FragColor = vec4(col, uOpacity); }",
    side: BackSide,
    transparent: true,
    depthWrite: false,
    fog: false,
  });
  const skySphere = new Mesh(new SphereGeometry(SKY_RADIUS, 24, 14), skyMaterial);
  skySphere.frustumCulled = false;
  skySphere.renderOrder = -6;
  skySphere.userData.noPick = true;

  // ---- the foam where the waterfall meets the cloud: many small light-blue and white blocks that streak past
  const foamMaterial = new MeshBasicMaterial({ color: 0xffffff, fog: false });
  const foamMesh = new InstancedMesh(unit, foamMaterial, FOAM);
  foamMesh.frustumCulled = false;
  foamMesh.userData.noPick = true;
  const FOAM_COLOURS = [0xffffff, 0xffffff, 0xcfeaff, 0x9bd3ff];
  const foamSlots = Array.from({ length: FOAM }, (_, i) => {
    foamMesh.setColorAt(i, new Color(FOAM_COLOURS[i % FOAM_COLOURS.length]));
    return { x: (rnd() - 0.5) * 2, y: (rnd() - 0.5) * 2, u: rnd(), size: 0.25 + rnd() * 0.55 };
  });
  foamMesh.visible = false;

  // ---- wind lines
  const lineMaterial = new MeshBasicMaterial({ color: 0xfff1d2, transparent: true, opacity: 0.5, depthWrite: false, fog: false });
  const lines = new InstancedMesh(unit, lineMaterial, LINES);
  lines.frustumCulled = false;
  lines.userData.noPick = true;
  const lineSlots = Array.from({ length: LINES }, () => ({ x: (rnd() - 0.5) * 2, y: (rnd() - 0.5) * 2, u: rnd(), length: 0.6 + rnd() * 0.9 }));
  for (const slot of lineSlots) {
    // Keep the middle of the view clear, so the way ahead stays readable.
    const r = Math.hypot(slot.x, slot.y);
    if (r < 0.25) {
      slot.x *= 0.25 / Math.max(0.01, r) + 1;
      slot.y *= 0.25 / Math.max(0.01, r) + 1;
    }
  }

  // ---- the cover
  const shellMaterial = new MeshBasicMaterial({ color: 0xffffff, side: BackSide, transparent: true, opacity: 0, depthWrite: false, fog: false });
  const shell = new Mesh(new SphereGeometry(SHELL_RADIUS, 20, 12), shellMaterial);
  shell.frustumCulled = false;
  shell.renderOrder = -4;
  shell.userData.noPick = true;

  root.add(skySphere, clouds, giantMesh, foamMesh, lines, shell);
  root.visible = false;

  let dealt = false;

  return {
    root,
    attach(scene) {
      if (root.parent !== scene) scene.add(root);
    },
    detach() {
      root.removeFromParent();
    },
    update(dt, state, fresh = false) {
      root.visible = true;
      const stretch = 1 + clamp(state.speed, 0, 400) * 0.006;
      if (fresh || !dealt) {
        dealt = true;
        for (const c of cluster) {
          if (state.spawnMax > SPAWN.nearest + 20) place(c, state, SPAWN.nearest + rnd() * (state.spawnMax - SPAWN.nearest));
          else c.alive = false;
        }
      } else {
        for (const c of cluster) {
          const ahead = POS.copy(c.pos).sub(state.camera.pos).dot(state.forward);
          const behindIt = ahead < -SPAWN.behind;
          if (c.alive && !behindIt) continue;
          if (state.spawnMax > SPAWN.nearest + 20) place(c, state, SPAWN.nearest + (0.35 + 0.65 * rnd()) * (state.spawnMax - SPAWN.nearest));
          else c.alive = false;
        }
      }
      if (state.half !== half) {
        half = state.half;
        giantBudget = half === "out" ? 4 : 2;
        giantWait = 0;
      }
      if (fresh) {
        giantBudget = 4;
        giantWait = 0.15;
        half = "out";
        for (const c of giant) c.alive = false;
      }
      giantWait -= dt;
      for (const c of giant) {
        if (c.alive && POS.copy(c.pos).sub(state.camera.pos).dot(state.forward) < -50) c.alive = false;
        if (!c.alive && state.giants && giantBudget > 0 && giantWait <= 0 && state.speed > 90) {
          giantSide = -giantSide;
          const size = 20 + rnd() * 10;
          const lateral = giantSide * (10 + size * 0.65 + rnd() * 5);
          RIGHT.set(1, 0, 0).applyQuaternion(state.camera.quat);
          UPV.set(0, 1, 0).applyQuaternion(state.camera.quat);
          c.pos.copy(state.camera.pos).addScaledVector(state.forward, state.speed * 0.5 + 40).addScaledVector(RIGHT, lateral).addScaledVector(UPV, (rnd() - 0.35) * 12);
          c.yaw = Math.atan2(state.forward.x, state.forward.z);
          c.scale = 1;
          c.alive = true;
          c.boxes = [];
          const humps = 3;
          for (let h = 0; h < humps; h += 1) {
            const w = size * (0.55 + rnd() * 0.4);
            const hh = size * (0.4 + rnd() * 0.45);
            c.boxes.push({ ox: (h - 1) * size * 0.5 + (rnd() - 0.5) * 2, oy: hh / 2, oz: (rnd() - 0.5) * size * 0.3, sx: w, sy: hh, sz: w * (0.8 + rnd() * 0.5) });
          }
          c.boxes.push({ ox: 0, oy: -size * 0.04, oz: 0, sx: size * 1.7, sy: size * 0.25, sz: size * 0.9 });
          giantBudget -= 1;
          giantWait = 0.2 + rnd() * 0.12;
        }
      }
      giant.forEach((c, i) => writeGiant(i, c, stretch, state.size));
      giantMesh.instanceMatrix.needsUpdate = true;
      giantMaterial.emissive.copy(state.skyHorizon).lerp(WHITE, SOFT_UNDERSIDE).multiplyScalar(0.5);
      skySphere.position.copy(state.camera.pos);
      skyMaterial.uniforms.uTop.value.copy(state.skyTop);
      skyMaterial.uniforms.uHorizon.value.copy(state.skyHorizon);
      skyMaterial.uniforms.uGlowDir.value.copy(state.forward);
      skyMaterial.uniforms.uGlow.value = state.glow;
      skyMaterial.uniforms.uGlowColor.value.copy(state.glowColor ?? GOLD_GLOW);
      skyMaterial.uniforms.uOpacity.value = clamp(state.sky, 0, 1);
      skySphere.visible = state.sky > 0.004;
      cluster.forEach((c, i) => writeCluster(i, c, stretch, state.size));
      clouds.instanceMatrix.needsUpdate = true;
      clouds.count = CLUSTERS * BOXES_PER_CLUSTER;

      foamMesh.visible = state.foam > 0.01;
      if (foamMesh.visible) {
        RIGHT.set(1, 0, 0).applyQuaternion(state.camera.quat);
        UPV.set(0, 1, 0).applyQuaternion(state.camera.quat);
        foamSlots.forEach((slot, i) => {
          slot.u -= (Math.max(state.speed, 60) * dt) / 40;
          if (slot.u < 0) slot.u += 1;
          const depth = 9 + slot.u * 34;
          const reach = 0.55 + slot.u * 0.9;
          const long = 0.6 + state.speed * 0.02 * slot.size;
          const grow = state.foam * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(slot.u * 1.0, 1)) ** 0.5);
          POS.copy(state.camera.pos).addScaledVector(state.forward, depth).addScaledVector(RIGHT, slot.x * depth * 0.62 * reach).addScaledVector(UPV, slot.y * depth * 0.4 * reach);
          SCALE.set(slot.size * grow, slot.size * grow, long * grow);
          MATRIX.compose(POS, state.camera.quat, SCALE);
          foamMesh.setMatrixAt(i, MATRIX);
        });
        foamMesh.instanceMatrix.needsUpdate = true;
      }

      // Lines: they ride in the camera's frame and slide backwards at the flight's speed.
      const fast = clamp((state.speed - 25) / 90, 0, 1);
      lineMaterial.opacity = 0.5 * fast;
      lines.visible = fast > 0.01;
      if (lines.visible) {
        RIGHT.set(1, 0, 0).applyQuaternion(state.camera.quat);
        UPV.set(0, 1, 0).applyQuaternion(state.camera.quat);
        const tall = 3 + state.camera.fov * 0.13;
        lineSlots.forEach((slot, i) => {
          slot.u -= (state.speed * dt) / 70;
          if (slot.u < 0) slot.u += 1;
          const depth = 6 + slot.u * 64;
          const len = 1 + state.speed * 0.032 * slot.length;
          const fade = Math.sin(Math.PI * slot.u) ** 0.7;
          POS.copy(state.camera.pos).addScaledVector(state.forward, depth).addScaledVector(RIGHT, slot.x * tall * (0.4 + slot.u) * 1.6).addScaledVector(UPV, slot.y * tall * (0.4 + slot.u));
          const thick = (0.16 + 0.12 * slot.u) * fade;
          SCALE.set(thick, thick, len * (0.35 + 0.65 * fade));
          MATRIX.compose(POS, state.camera.quat, SCALE);
          lines.setMatrixAt(i, MATRIX);
        });
        lines.instanceMatrix.needsUpdate = true;
      }

      shell.position.copy(state.camera.pos);
      shellMaterial.color.copy(state.coverColor);
      cloudMaterial.emissive.copy(state.skyHorizon).lerp(WHITE, SOFT_UNDERSIDE).multiplyScalar(state.giants ? 0.55 : 0.95);
      shellMaterial.opacity = clamp(state.cover, 0, 1);
      shell.visible = state.cover > 0.005;
    },
    hide() {
      root.visible = false;
      dealt = false;
    },
    dispose() {
      root.removeFromParent();
      unit.dispose();
      cloudMaterial.dispose();
      lineMaterial.dispose();
      giantMaterial.dispose();
      giantMesh.dispose();
      foamMaterial.dispose();
      foamMesh.dispose();
      skyMaterial.dispose();
      skySphere.geometry.dispose();
      shell.geometry.dispose();
      shellMaterial.dispose();
      clouds.dispose();
      lines.dispose();
    },
  };
}
