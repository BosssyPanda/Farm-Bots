/**
 * The daily goal sun on the living map (owner's pick "Sun over the island", 23 Dec 2026): a wooden arc of blocks and a blocky
 * glowing sun that stand BEHIND the island, so windmill, trees and towers pass in front of them. One object serves all 9 islands:
 * every frame it is put into the scene being drawn, far behind the island along the camera's view, and each block is placed
 * through the camera (unprojected from a screen place), so it stays where the window says while the drone shot turns. The
 * sun's place comes from lib/stores/dailySun.ts: it eases there in about 1.2 s (at once under reduced motion), lights up with
 * rays when the goal is reached, and sinks away while a flight or a close view is under way.
 */
import { AdditiveBlending, BoxGeometry, CanvasTexture, Euler, Group, Mesh, MeshLambertMaterial, Quaternion, Scene, Sprite, SpriteMaterial, Vector3, type PerspectiveCamera } from "three";
import { SKY_BAND_PX } from "./mapCam";
import { useDailySun } from "@/lib/stores/dailySun";

export { SKY_BAND_PX };

/** How far behind the camera's target plane the arc stands, in metres: past every island's far edge and tower. */
const DEPTH = 330;
/** Layout in window shares (the picked picture): the arc's ends and its top. */
const ARC = Object.freeze({ left: 0.25, right: 0.75, endY: 0.14, topY: 0.07 });
/** Block sizes on a 900 px high window (they scale with the window's height). */
const ARC_BLOCK_PX = 10;
const SUN_BLOCK_PX = 11;
const SUN_RADIUS = 3.6;
const ARC_COUNT = 48;
const CLIMB_SECONDS = 1.2;

/** Real cubes seen from a slight angle (a camera-relative tilt), lit by the scene's lights and by a glow of their own. */
const TILT = new Quaternion().setFromEuler(new Euler(0.3, -0.42, 0));
const wood = (color: number, emissive = 0x000000, power = 0): MeshLambertMaterial => new MeshLambertMaterial({ color, emissive, emissiveIntensity: power, fog: false });
const WOOD = wood(0x8a5a3e, 0x2a160a, 0.35);
const WOOD_HI = wood(0xa8714e, 0x2a160a, 0.35);
const WOOD_GLOW = wood(0xe0a24a, 0xffa733, 0.75);
const WOOD_GLOW_HI = wood(0xf0b85c, 0xffa733, 0.85);
const GOLD = [wood(0xffc23d, 0xffa21a, 0.7), wood(0xffd263, 0xffb22e, 0.75), wood(0xf5a928, 0xe08a10, 0.65)];
const GOLD_GOAL = [wood(0xffd05a, 0xffb52a, 0.95), wood(0xffe283, 0xffc948, 1), wood(0xffbd3a, 0xffa21a, 0.9)];
const RAY = wood(0xffd76a, 0xffc13a, 1);
const UNIT = new BoxGeometry(1, 1, 1);

/** A soft warm halo: a radial gradient on a sprite behind the sun, added to the picture. */
function haloTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx !== null) {
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
    g.addColorStop(0, "rgba(255,214,110,0.95)");
    g.addColorStop(0.35, "rgba(255,190,80,0.45)");
    g.addColorStop(1, "rgba(255,170,60,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  return new CanvasTexture(canvas);
}

export interface SunRig {
  /** Puts the sun into `scene` behind the island and places every block through `camera`; `shown` false sinks it away. */
  frame(scene: Scene, camera: PerspectiveCamera, width: number, height: number, dt: number, shown: boolean, reduced: boolean): void;
  /** The sun's centre on the window in px (picture tools and tests), null while it is away. */
  readonly centre: { readonly x: number; readonly y: number } | null;
  /** Whether the sun still moves (a climb, a sink or a moment): the frame loop keeps drawing. */
  readonly busy: boolean;
  dispose(): void;
}

function arcGeometry(width: number, height: number): { xc: number; yc: number; r: number; a: number } {
  const w = ((ARC.right - ARC.left) * width) / 2;
  const sag = (ARC.endY - ARC.topY) * height;
  const r = (w * w + sag * sag) / (2 * sag);
  return { xc: width / 2, yc: ARC.topY * height + r, r, a: Math.asin(w / r) };
}

const ray = new Vector3();
const eye = new Vector3();
const fwd = new Vector3();

export function createSunRig(): SunRig {
  const group = new Group();
  group.name = "daily-sun";
  const make = (material: MeshLambertMaterial): Mesh => {
    const mesh = new Mesh(UNIT, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = -10;
    group.add(mesh);
    return mesh;
  };
  const beams = Array.from({ length: ARC_COUNT }, () => make(WOOD));
  // The sun: a ball of cubes (only the outer ones are made), shaded by their place so its steps read as a round blocky ball.
  const ball: Array<{ mesh: Mesh; ix: number; iy: number; iz: number; shade: number }> = [];
  const R = SUN_RADIUS;
  const inside = (x: number, y: number, z: number): boolean => Math.hypot(x, y, z) <= R + 0.35;
  for (let iz = -4; iz <= 4; iz += 1) for (let iy = -4; iy <= 4; iy += 1) for (let ix = -4; ix <= 4; ix += 1) {
    if (!inside(ix, iy, iz)) continue;
    if (inside(ix + 1, iy, iz) && inside(ix - 1, iy, iz) && inside(ix, iy + 1, iz) && inside(ix, iy - 1, iz) && inside(ix, iy, iz + 1) && inside(ix, iy, iz - 1)) continue;
    const light = (-ix * 0.5 + iy * 0.7 + iz * 0.5) / R;
    ball.push({ mesh: make(GOLD[1] as MeshLambertMaterial), ix, iy, iz, shade: light > 0.35 ? 1 : light < -0.35 ? 2 : 0 });
  }
  const rays = Array.from({ length: 16 }, () => make(RAY));
  const halo = new Sprite(new SpriteMaterial({ map: haloTexture(), blending: AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
  halo.renderOrder = -11;
  halo.frustumCulled = false;
  group.add(halo);

  let shown = useDailySun.getState().from;
  let vis = 0;
  let burst = 0;
  let lastMoment = useDailySun.getState().momentId;
  let clock = 0;
  let centre: { x: number; y: number } | null = null;
  let busy = false;
  const q = new Quaternion();
  const qz = new Quaternion();
  const zAxis = new Vector3(0, 0, 1);

  /** Puts a piece on the window (px from the top left) at the group's depth, `layer` nearer for each step, facing the tilted camera. */
  const place = (mesh: Mesh | Sprite, camera: PerspectiveCamera, width: number, height: number, px: number, py: number, sizePx: number, layer = 0, turn = 0, stretch = 1): void => {
    const depth = DEPTH - layer * 0.6;
    ray.set((px / width) * 2 - 1, 1 - (py / height) * 2, 0.5).unproject(camera).sub(eye).normalize();
    mesh.position.copy(eye).addScaledVector(ray, depth / Math.max(0.2, ray.dot(fwd)));
    const metres = ((2 * Math.tan((camera.fov * Math.PI) / 360)) * depth * sizePx) / height;
    if (mesh instanceof Sprite) {
      mesh.scale.set(metres, metres, 1);
      return;
    }
    qz.setFromAxisAngle(zAxis, turn);
    q.copy(camera.quaternion).multiply(qz).multiply(TILT);
    mesh.quaternion.copy(q);
    mesh.scale.set(metres * stretch, metres, metres);
  };

  return {
    get centre() {
      return centre;
    },
    get busy() {
      return busy;
    },
    frame(scene, camera, width, height, dt, isShown, reduced) {
      if (group.parent !== scene) scene.add(group);
      const state = useDailySun.getState();
      clock += dt;
      const target = state.target;
      const wantVis = isShown ? 1 : 0;
      if (vis < 0.02 && wantVis === 0) shown = state.from;
      if (reduced) {
        shown = target;
        vis = wantVis;
      } else {
        shown += (target - shown) * (1 - Math.exp((-dt * 4.2) / CLIMB_SECONDS));
        if (Math.abs(target - shown) < 0.002) shown = target;
        vis += (wantVis - vis) * (1 - Math.exp(-dt * 6));
        if (Math.abs(wantVis - vis) < 0.01) vis = wantVis;
      }
      if (state.momentId !== lastMoment) {
        lastMoment = state.momentId;
        burst = reduced ? 1 : 2.5;
      }
      if (burst > 0) burst = Math.max(0, burst - (reduced ? 0 : dt));
      busy = vis !== wantVis || shown !== target || burst > 0 || (state.reached && vis > 0);
      camera.updateMatrixWorld();
      eye.setFromMatrixPosition(camera.matrixWorld);
      fwd.set(0, 0, -1).applyQuaternion(camera.quaternion);
      const g = arcGeometry(width, height);
      const k = height / 900;
      const A = ARC_BLOCK_PX * k;
      const U = SUN_BLOCK_PX * k;
      const point = (t: number): { x: number; y: number } => {
        const angle = -g.a + 2 * g.a * t;
        return { x: g.xc + g.r * Math.sin(angle), y: g.yc - g.r * Math.cos(angle) };
      };
      const drop = (1 - vis) * 60 * k;
      // The arc: beams along the curve; the part the sun has passed glows softly, the rest is plain wood.
      for (let i = 0; i < ARC_COUNT; i += 1) {
        const t0 = i / ARC_COUNT;
        const t1 = (i + 1) / ARC_COUNT;
        const p0 = point(t0);
        const p1 = point(t1);
        const mid = point((t0 + t1) / 2);
        const length = Math.hypot(p1.x - p0.x, p1.y - p0.y);
        const lit = (t0 + t1) / 2 <= shown && shown > 0;
        const beam = beams[i] as Mesh;
        beam.material = lit ? (i % 2 === 0 ? WOOD_GLOW : WOOD_GLOW_HI) : i % 2 === 0 ? WOOD : WOOD_HI;
        place(beam, camera, width, height, mid.x, mid.y + drop, 2.1 * A * vis, 0, -Math.atan2(p1.y - p0.y, p1.x - p0.x), (length * 1.1) / (2.1 * A));
        beam.visible = vis > 0.02;
      }
      const sp = point(shown);
      const reached = state.reached;
      const grow = (reached ? 1.25 : 1) * (reached ? 1 + 0.03 * Math.sin(clock * 3) : 1) * (burst > 1.8 ? 1 + (burst - 1.8) * 0.5 : 1);
      const cx = sp.x;
      const cy = sp.y + drop;
      centre = vis > 0.05 ? { x: sp.x, y: sp.y + drop } : null;
      const palette = reached ? GOLD_GOAL : GOLD;
      ball.forEach((piece) => {
        piece.mesh.material = palette[piece.shade] as MeshLambertMaterial;
        place(piece.mesh, camera, width, height, cx + piece.ix * U * grow, cy + piece.iy * U * grow, U * 1.02 * grow * vis, 2 - piece.iz * 0.01);
        piece.mesh.visible = vis > 0.02;
      });
      halo.visible = vis > 0.02;
      (halo.material as SpriteMaterial).opacity = (reached ? 0.6 : 0.28) * vis;
      place(halo, camera, width, height, cx, cy, U * (reached ? 22 : 15) * grow, 4);
      rays.forEach((mesh, i) => {
        const a = (i / rays.length) * Math.PI * 2 + clock * 0.12;
        const reach = (R + 2.6 + (i % 2 === 0 ? 1.2 : 0) + (burst > 0 ? Math.min(2, burst) * 0.8 : 0)) * U * grow;
        place(mesh, camera, width, height, cx + Math.cos(a) * reach, cy + Math.sin(a) * reach, U * (i % 2 === 0 ? 1.3 : 0.9) * grow * vis, 3, a);
        mesh.visible = reached && vis > 0.02;
      });
    },
    dispose() {
      group.removeFromParent();
    },
  };
}
