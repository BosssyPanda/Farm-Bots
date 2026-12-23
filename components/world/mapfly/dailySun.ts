/**
 * The daily goal sun on the living map (owner's pick "Sun over the island", 23 Dec 2026): a wooden arc of blocks and a blocky
 * glowing sun that stand BEHIND the island, so windmill, trees and towers pass in front of them. One object serves all 9 islands:
 * every frame it is put into the scene being drawn, far behind the island along the camera's view, and each block is placed
 * through the camera (unprojected from a screen place), so it stays where the window says while the drone shot turns. The
 * sun's place comes from lib/stores/dailySun.ts: it eases there in about 1.2 s (at once under reduced motion), lights up with
 * rays when the goal is reached, and sinks away while a flight or a close view is under way.
 */
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, Scene, Vector3, type PerspectiveCamera } from "three";
import { useDailySun } from "@/lib/stores/dailySun";

/** How far behind the camera's target plane the arc stands, in metres: past every island's far edge and tower. */
const DEPTH = 330;
/** Layout in window shares (the picked picture): the arc's ends, its top, and the sun's size. */
const ARC = Object.freeze({ left: 0.25, right: 0.75, endY: 0.16, topY: 0.045 });
const BLOCK_PX = 12;
const SUN_BLOCKS = 4.4;
const ARC_COUNT = 56;
const CLIMB_SECONDS = 1.2;

const INK = new MeshBasicMaterial({ color: 0x2b1d14, fog: false });
const WOOD = new MeshBasicMaterial({ color: 0x8a5a3e, fog: false });
const WOOD_HI = new MeshBasicMaterial({ color: 0xa8714e, fog: false });
const LIT = new MeshBasicMaterial({ color: 0xffd27a, fog: false });
const SUN = new MeshBasicMaterial({ color: 0xffe9a6, fog: false });
const SUN_CORE = new MeshBasicMaterial({ color: 0xfff6d0, fog: false });
const SUN_DIM = new MeshBasicMaterial({ color: 0xffd45a, fog: false });
const RAY = new MeshBasicMaterial({ color: 0xffe08a, fog: false });
const UNIT = new BoxGeometry(1, 1, 1);

export interface SunRig {
  /** Puts the sun into `scene` behind the island and places every block through `camera`; `shown` false sinks it away. */
  frame(scene: Scene, camera: PerspectiveCamera, width: number, height: number, dt: number, shown: boolean, reduced: boolean): void;
  /** The sun's centre on the window in px (picture tools and tests), null while it is away. */
  readonly centre: { readonly x: number; readonly y: number } | null;
  /** Whether the sun still moves (a climb, a sink or a moment): the frame loop keeps drawing. */
  readonly busy: boolean;
  dispose(): void;
}

interface Piece {
  readonly mesh: Mesh;
  /** Place on the window, px from the top left, and the size in blocks. */
  px: number;
  py: number;
  size: number;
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
  const make = (material: MeshBasicMaterial): Mesh => {
    const mesh = new Mesh(UNIT, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = -10;
    group.add(mesh);
    return mesh;
  };
  const outline = Array.from({ length: ARC_COUNT }, () => make(INK));
  const body = Array.from({ length: ARC_COUNT }, (_, i) => make(i % 2 === 0 ? WOOD : WOOD_HI));
  const glow = Array.from({ length: ARC_COUNT }, () => make(LIT));
  // The sun: a round of blocks (radius 4.4 blocks), a lighter core, and 12 rays for the moment.
  const disc: Array<{ mesh: Mesh; ix: number; iy: number }> = [];
  const core: Array<{ mesh: Mesh; ix: number; iy: number }> = [];
  for (let iy = -5; iy <= 5; iy += 1) for (let ix = -5; ix <= 5; ix += 1) {
    const d = Math.hypot(ix, iy);
    if (d <= SUN_BLOCKS + 0.4) disc.push({ mesh: make(SUN), ix, iy });
    if (d <= 2.2) core.push({ mesh: make(SUN_CORE), ix, iy });
  }
  const rim = Array.from({ length: 28 }, () => make(INK));
  const rays = Array.from({ length: 12 }, () => make(RAY));
  const sunDim = disc.map((piece) => ({ ...piece, dim: make(SUN_DIM) }));
  for (const piece of sunDim) piece.dim.visible = false;

  let shown = useDailySun.getState().from;
  let vis = 0;
  let burst = 0;
  let lastMoment = useDailySun.getState().momentId;
  let clock = 0;
  let centre: { x: number; y: number } | null = null;
  let busy = false;

  const place = (mesh: Mesh, camera: PerspectiveCamera, width: number, height: number, px: number, py: number, blocks: number, scale: number, layer = 0): void => {
    // `layer` stands a piece 0.6 m nearer the camera than the one under it, so the blocks never fight over the same depth.
    const depth = DEPTH - layer * 0.6;
    ray.set((px / width) * 2 - 1, 1 - (py / height) * 2, 0.5).unproject(camera).sub(eye).normalize();
    const along = depth / Math.max(0.2, ray.dot(fwd));
    mesh.position.copy(eye).addScaledVector(ray, along);
    const metres = ((2 * Math.tan((camera.fov * Math.PI) / 360)) * depth * BLOCK_PX) / height;
    mesh.scale.setScalar(metres * blocks * scale);
    mesh.quaternion.copy(camera.quaternion);
    mesh.visible = scale > 0.02;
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
      if (reduced) {
        shown = target;
        vis = wantVis;
      } else {
        const k = 1 - Math.exp((-dt * 4.2) / CLIMB_SECONDS) ;
        shown += (target - shown) * k;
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
      const point = (t: number): { x: number; y: number } => {
        const angle = -g.a + 2 * g.a * t;
        return { x: g.xc + g.r * Math.sin(angle), y: g.yc - g.r * Math.cos(angle) };
      };
      // A sinking sun drops 60 px and shrinks; a rising one comes back up the same way.
      const drop = (1 - vis) * 60;
      const arcScale = vis;
      for (let i = 0; i < ARC_COUNT; i += 1) {
        const t = i / (ARC_COUNT - 1);
        const p = point(t);
        const lit = t <= shown + 0.0001 && shown > 0;
        place(outline[i] as Mesh, camera, width, height, p.x, p.y + drop, 1.7, arcScale, 0);
        place(body[i] as Mesh, camera, width, height, p.x, p.y + drop, 1.3, arcScale, 1);
        const glowMesh = glow[i] as Mesh;
        place(glowMesh, camera, width, height, p.x, p.y + drop, 0.8, lit ? arcScale : 0, 2);
      }
      const sp = point(shown);
      const pulse = state.reached ? 1 + 0.04 * Math.sin(clock * 3) : 1;
      const grow = (state.reached ? 1.12 : 1) * pulse * (burst > 1.8 ? 1 + (burst - 1.8) * 0.6 : 1);
      centre = vis > 0.05 ? { x: sp.x, y: sp.y + drop } : null;
      const cx = sp.x;
      const cy = sp.y + drop;
      const bPx = BLOCK_PX * 1.0;
      sunDim.forEach((piece) => {
        const useDim = !state.reached;
        piece.mesh.visible = false;
        place(piece.dim, camera, width, height, cx + piece.ix * bPx * grow, cy + piece.iy * bPx * grow, 1.02 * grow, useDim ? vis : 0, 3);
        piece.dim.visible = useDim && vis > 0.02;
        place(piece.mesh, camera, width, height, cx + piece.ix * bPx * grow, cy + piece.iy * bPx * grow, 1.02 * grow, useDim ? 0 : vis, 3);
      });
      core.forEach((piece) => place(piece.mesh, camera, width, height, cx + piece.ix * bPx * grow, cy + piece.iy * bPx * grow, 1.0 * grow, state.reached ? vis : 0, 4));
      // The rim: a ring of dark blocks just outside the disc, as on the signs' ink edges.
      rim.forEach((mesh, i) => {
        const a = (i / rim.length) * Math.PI * 2;
        place(mesh, camera, width, height, cx + Math.cos(a) * (SUN_BLOCKS + 1.1) * bPx * grow, cy + Math.sin(a) * (SUN_BLOCKS + 1.1) * bPx * grow, 0.9 * grow, vis, 2);
      });
      rays.forEach((mesh, i) => {
        const a = (i / rays.length) * Math.PI * 2 + clock * 0.15;
        const reach = (SUN_BLOCKS + 3.2 + (burst > 0 ? Math.min(2, burst) * 0.8 : 0)) * bPx * grow;
        place(mesh, camera, width, height, cx + Math.cos(a) * reach, cy + Math.sin(a) * reach, 1.5 * grow, state.reached ? vis : 0, 3);
      });
    },
    dispose() {
      group.removeFromParent();
    },
  };
}
