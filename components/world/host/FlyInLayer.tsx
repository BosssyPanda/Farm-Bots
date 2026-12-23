"use client";
/**
 * "Bossy flies in" in 3D (order fly-in; owner pick: Bossy brings the sign through the air, and the new crop stands in a light):
 * the real Bossy (the map's pilot Bossy), big and near the camera, flies in from the left with the wooden sign on 2 ropes swinging
 * below him, hovers and looks at the player; a warm light falls and the new crop or machine stands in it as its real model (the
 * farm's own boxes, components/world/blocky/farm/models.mjs). The island stays in view. Closing sends him off to the right.
 * Everything is placed in the camera's frame, so it is the same at every window size. Loaded only when a sign is up.
 * Reduced motion: it is simply there (no flight, no swing, no bobbing). The words are also real text for screen readers
 * (components/screens/kitIsland/FlyInPresenter.tsx); the sign's picture here is drawn at the screen's pixel density.
 */
import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { AdditiveBlending, BoxGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, SRGBColorSpace, Vector3, type PerspectiveCamera } from "three";
import type { SceneActivity } from "@/components/world/scene/sceneBridge";
import { PALETTE } from "@/components/world/blocky/grid.mjs";
import { CROP_BOXES, machineStatic } from "@/components/world/blocky/farm/models.mjs";
import { createFlightBossy } from "@/components/world/mapfly/flightBossy";
import { clamp, easeOutCubic, lerp, smooth } from "@/components/world/mapfly/camPose";
import { useFlyIn, type FlySign } from "@/lib/stores/flyIn";
import type { BlockyRuntime } from "./blockyRuntime";

const DISTANCE = 16;
const IN_SECONDS = 1.5;
const OUT_SECONDS = 1.0;
const BOSSY_HEIGHT_SHARE = 0.27;

type Box = readonly [number, number, number, number, number, number, number | string, number?];

/** The sign's picture: wood like the kit's planks, 4 nails, the large words, the line under them and a short line for each other thing. */
function drawSign(sign: FlySign): CanvasTexture {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.round(1024 * dpr * 1.25);
  const h = Math.round(w / 2);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (ctx === null) throw new Error("no 2d context");
  const u = w / 1024;
  const family = getComputedStyle(document.querySelector('[data-kit-part="run"]') ?? document.body).fontFamily || "system-ui, sans-serif";
  ctx.fillStyle = "#6b4528";
  ctx.fillRect(0, 0, w, h);
  const bands = ["#95623a", "#8d5c36", "#855631"];
  bands.forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.fillRect(14 * u, (14 + (i * (512 - 28)) / 3) * u, (1024 - 28) * u, ((512 - 28) / 3 - 5) * u);
  });
  ctx.fillStyle = "#2b1d14";
  for (const [x, y] of [[40, 40], [984, 40], [40, 472], [984, 472]] as const) {
    ctx.beginPath();
    ctx.arc(x * u, y * u, 9 * u, 0, Math.PI * 2);
    ctx.fill();
  }
  const fit = (text: string, size: number, max: number): number => {
    ctx.font = `700 ${size * u}px ${family}`;
    const width = ctx.measureText(text).width;
    return width > max * u ? size * (max * u) / width : size;
  };
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const line = (text: string, y: number, size: number, color: string, shadow: boolean): void => {
    const s = fit(text, size, 880);
    ctx.font = `700 ${s * u}px ${family}`;
    if (shadow) {
      ctx.fillStyle = "#2b1d14";
      ctx.fillText(text, 512 * u, (y + s * 0.07) * u);
    }
    ctx.fillStyle = color;
    ctx.fillText(text, 512 * u, y * u);
  };
  const extra = sign.also.length;
  line(sign.headline, extra > 0 ? 150 : 175, 104, "#faf4e6", true);
  line(sign.detail, extra > 0 ? 268 : 320, 46, "#fff0cf", false);
  sign.also.slice(0, 3).forEach((text, i) => line(text, 340 + i * 44, 36, "#f1d9a6", false));
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** The new thing as its real model: boxes of the farm's own crop or machine, scaled to stand about `height` tall. */
function modelOf(model: NonNullable<FlySign["model"]>, height: number): Group {
  const group = new Group();
  const boxes: Box[] = [];
  const unit = new BoxGeometry(1, 1, 1);
  if (model.kind === "crop") {
    for (const [cx, y0, cz, sx, sy, sz, colour] of CROP_BOXES(model.id.toUpperCase(), 3, 0) as number[][]) boxes.push([cx - sx / 2, y0, cz - sz / 2, cx + sx / 2, y0 + sy, cz + sz / 2, colour as number]);
    for (const dx of [-0.6, 0.6, 0]) for (const [cx, y0, cz, sx, sy, sz, colour] of CROP_BOXES(model.id.toUpperCase(), 3, 0) as number[][]) boxes.push([cx + dx * 1.1 - sx / 2, y0, cz + (dx === 0 ? 0.7 : -0.1) - sz / 2, cx + dx * 1.1 + sx / 2, y0 + sy, cz + (dx === 0 ? 0.7 : -0.1) + sz / 2, colour as number]);
  } else {
    for (const box of machineStatic(model.id, { width: 6, height: 4 })) boxes.push(box as unknown as Box);
  }
  let top = 0.01;
  for (const b of boxes) top = Math.max(top, b[4]);
  const scale = height / top;
  const holder = new Group();
  const centre = new Vector3();
  let count = 0;
  for (const b of boxes) {
    centre.x += (b[0] + b[3]) / 2;
    centre.z += (b[2] + b[5]) / 2;
    count += 1;
  }
  for (const [x0, y0, z0, x1, y1, z1, colour] of boxes) {
    const hex = typeof colour === "string" ? ((PALETTE as Record<string, { c: number[] }>)[colour]?.c[0] ?? 0xb98a5a) : colour;
    const material = new MeshLambertMaterial({ color: hex, emissive: new Color(hex).multiplyScalar(0.3) });
    const mesh = new Mesh(unit, material);
    mesh.scale.set(Math.max(0.02, x1 - x0), Math.max(0.02, y1 - y0), Math.max(0.02, z1 - z0));
    mesh.position.set((x0 + x1) / 2 - centre.x / Math.max(1, count), (y0 + y1) / 2, (z0 + z1) / 2 - centre.z / Math.max(1, count));
    holder.add(mesh);
  }
  holder.scale.setScalar(scale);
  group.add(holder);
  return group;
}

interface Scene3d {
  update(dt: number, camera: PerspectiveCamera, leaving: boolean): boolean;
  dispose(): void;
}

function build(runtime: BlockyRuntime, sign: FlySign, reduced: boolean): Scene3d {
  const scene = runtime.scene;
  const root = new Group();
  scene.add(root);
  const bossy = createFlightBossy();
  bossy.attach(scene);
  const texture = drawSign(sign);
  const signGroup = new Group();
  const panel = new Mesh(new PlaneGeometry(1, 0.5), new MeshBasicMaterial({ map: texture, side: DoubleSide, toneMapped: false, color: new Color(1.25, 1.25, 1.25) }));
  signGroup.add(panel);
  const ropeMaterial = new MeshBasicMaterial({ color: 0x6b4a2f });
  const ropes = [new Mesh(new BoxGeometry(1, 1, 1), ropeMaterial), new Mesh(new BoxGeometry(1, 1, 1), ropeMaterial)];
  for (const rope of ropes) signGroup.add(rope);
  root.add(signGroup);
  const light = new Group();
  const cone = new Mesh(new CylinderGeometry(0.35, 1, 1, 24, 1, true), new MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0.2, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false }));
  const disc = new Mesh(new CylinderGeometry(1, 1, 0.02, 32), new MeshBasicMaterial({ color: 0xffe9b8, transparent: true, opacity: 0.55, blending: AdditiveBlending, depthWrite: false, fog: false }));
  light.add(cone, disc);
  root.add(light);
  let thing: Group | null = null;
  let thingFor = 0;
  let clock = 0;
  let outClock = 0;
  const fwd = new Vector3();
  const right = new Vector3();
  const up = new Vector3();
  const pos = new Vector3();
  const dir = new Vector3();
  const place = (camera: PerspectiveCamera, out: Vector3, x: number, y: number, distance: number): Vector3 => out.copy(camera.position).addScaledVector(fwd, distance).addScaledVector(right, x).addScaledVector(up, y);

  return {
    update(dt, camera, leaving) {
      clock += dt;
      if (leaving) outClock += dt;
      camera.updateMatrixWorld();
      fwd.set(0, 0, -1).applyQuaternion(camera.quaternion);
      right.set(1, 0, 0).applyQuaternion(camera.quaternion);
      up.set(0, 1, 0).applyQuaternion(camera.quaternion);
      const H = 2 * DISTANCE * Math.tan((camera.fov * Math.PI) / 360);
      const W = H * camera.aspect;
      const arrive = reduced ? 1 : easeOutCubic(clock / IN_SECONDS);
      const away = reduced ? (leaving ? 1 : 0) : clamp(outClock / OUT_SECONDS, 0, 1);
      const awayE = away * away * (3 - 2 * away);
      const bob = reduced ? 0 : Math.sin(clock * 1.7) * 0.012 * H * smooth((clock - 0.8) / 0.7);
      const x = lerp(-0.78 * W, -0.19 * W, arrive) + awayE * 1.2 * W;
      const y = 0.17 * H + bob + (leaving ? awayE * 0.05 * H : 0);
      // Bossy: big and near, facing the way he flies, then the player.
      const k = (BOSSY_HEIGHT_SHARE * H) / 1.4;
      bossy.root.scale.setScalar(k);
      place(camera, pos, x, y, DISTANCE);
      const turn = smooth((arrive - 0.6) / 0.4) * (1 - smooth(away * 3));
      dir.copy(right).lerp(fwd.clone().multiplyScalar(-1), turn).normalize();
      const lamps = runtime.env.env.lamps;
      bossy.update(Math.max(dt, 1 / 120), { pos: new Vector3(pos.x, pos.y - 0.7 * k + 1.6, pos.z), dir, bank: reduced ? 0 : -0.25 * (1 - arrive) * 1, wave: reduced ? 0 : smooth((clock - 1.4) / 0.2) * (1 - smooth((clock - 2.8) / 0.3)) }, lamps);
      // The sign: on 2 ropes from his hands, swinging while he flies and settling as he hovers.
      const signW = 0.44 * W;
      const rope = 0.07 * H;
      const swing = reduced ? 0 : (0.32 * (1 - arrive) + 0.09 * Math.exp(-0.35 * Math.max(0, clock - IN_SECONDS)) + 0.35 * awayE) * Math.sin(clock * 2.3);
      place(camera, pos, x, y - 0.11 * H, DISTANCE - 0.2);
      signGroup.position.copy(pos);
      signGroup.quaternion.copy(camera.quaternion);
      signGroup.rotateZ(swing);
      panel.scale.set(signW, signW, 1);
      panel.position.set(0, -rope - signW * 0.25, 0);
      ropes.forEach((r, i) => {
        const side = i === 0 ? -1 : 1;
        const bx = side * signW * 0.42;
        const by = -rope - 0.002;
        const length = Math.hypot(bx, by);
        r.scale.set(0.004 * H, length, 0.004 * H);
        r.position.set(bx / 2, by / 2, 0);
        r.rotation.z = Math.atan2(bx, -by) * -1 + Math.PI;
        r.rotation.z = -Math.atan2(bx, -by);
      });
      // The light and the new thing, to the right of the sign.
      const lx = 0.3 * W;
      const lowY = -0.2 * H;
      const lit = reduced ? (leaving ? 0 : 1) : smooth((clock - 1.0) / 0.6) * (1 - awayE);
      light.visible = lit > 0.01;
      place(camera, pos, lx, 0.0, DISTANCE + 0.3);
      light.position.copy(pos);
      light.quaternion.copy(camera.quaternion);
      const height = 0.62 * H;
      cone.scale.set(0.2 * H, height, 0.2 * H);
      cone.position.set(0, height / 2 + lowY, 0);
      disc.scale.set(0.16 * H, 1, 0.1 * H);
      disc.position.set(0, lowY, 0);
      (cone.material as MeshBasicMaterial).opacity = 0.2 * lit;
      (disc.material as MeshBasicMaterial).opacity = 0.55 * lit;
      if (sign.model !== null && thing === null) {
        thing = modelOf(sign.model, 0.26 * H);
        root.add(thing);
        thingFor = H;
      }
      if (thing !== null) {
        place(camera, pos, lx, lowY + 0.02 * H, DISTANCE);
        thing.position.copy(pos);
        thing.quaternion.copy(camera.quaternion);
        thing.rotateY(-0.45 + (reduced ? 0 : clock * 0.35));
        thing.scale.setScalar(Math.max(0.001, lit) * (H / Math.max(thingFor, 1e-6)));
        thing.visible = lit > 0.01;
      }
      return leaving && away >= 1;
    },
    dispose() {
      bossy.detach();
      bossy.dispose();
      root.removeFromParent();
      texture.dispose();
      panel.geometry.dispose();
      (panel.material as MeshBasicMaterial).dispose();
      cone.geometry.dispose();
      disc.geometry.dispose();
      (cone.material as MeshBasicMaterial).dispose();
      (disc.material as MeshBasicMaterial).dispose();
      ropeMaterial.dispose();
      root.traverse((object) => {
        const mesh = object as Mesh;
        if (mesh.isMesh && mesh.material instanceof MeshLambertMaterial) mesh.material.dispose();
      });
    },
  };
}

export interface FlyInLayerProps {
  readonly runtime: BlockyRuntime;
  readonly camera: PerspectiveCamera;
  readonly activity: SceneActivity;
  readonly reduced: boolean;
}

export default function FlyInLayer({ runtime, camera, activity, reduced }: FlyInLayerProps): null {
  const invalidate = useThree((state) => state.invalidate);
  const sceneRef = useRef<Scene3d | null>(null);
  useEffect(() => {
    const sign = useFlyIn.getState().sign;
    if (sign === null) return undefined;
    const made = build(runtime, sign, reduced);
    sceneRef.current = made;
    activity.setLiftMoving(true);
    invalidate();
    return () => {
      activity.setLiftMoving(false);
      made.dispose();
      sceneRef.current = null;
      invalidate();
    };
  }, [runtime, reduced, activity, invalidate]);
  useFrame((_, delta) => {
    const made = sceneRef.current;
    if (made === null) return;
    const done = made.update(Math.min(delta, 0.05), camera, useFlyIn.getState().phase === "out");
    if (done) useFlyIn.getState().clear();
    else invalidate();
  });
  return null;
}
