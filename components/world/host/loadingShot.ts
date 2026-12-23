/**
 * The picture tool of the island's loading page (order loading-v2): from the live 3D at the island's loading orbit it makes
 * the island alone on a clear background (alpha by drawing on 2 backgrounds), Bossy alone, and a "which block is this
 * pixel" picture where every group of blocks has its own flat value. Development and measuring builds only (the same switch
 * as mapHands). Run by scripts/loading/shoot.mjs, which writes public/loading/<island>/.
 */
import { Box3, Color, ShaderMaterial, Vector3, WebGLRenderTarget, NearestFilter, RGBAFormat, UnsignedByteType, type Object3D, type PerspectiveCamera, type WebGLRenderer } from "three";
import type { BlockyComposer } from "./blockyComposer";
import type { BlockyRuntime } from "./blockyRuntime";
import { LOADING_FOV, loadingOrbit } from "@/components/world/mapfly/mapDirector";
import { makePose, orbitPose, readCamera, writeCamera } from "@/components/world/mapfly/camPose";

const enabled = process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_MAP_HANDS === "1";

export interface LoadingShot {
  readonly width: number;
  readonly height: number;
  readonly island: string;
  readonly bossy: string;
  readonly ids: string;
  readonly bossyBig: string;
  readonly clouds: string;
  readonly meta: unknown;
}

const ID_VERTEX = `
  varying vec3 vWorld;
  void main() {
    vec4 local = vec4(position, 1.0);
    #ifdef USE_INSTANCING
      local = instanceMatrix * local;
    #endif
    vec4 world = modelMatrix * local;
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;
const ID_FRAGMENT = `
  uniform vec3 uOrigin; uniform vec3 uCell; varying vec3 vWorld;
  void main() {
    vec3 vCell = floor((vWorld - uOrigin) / uCell);
    float id = vCell.x + 64.0 * (vCell.y + 64.0 * vCell.z);
    gl_FragColor = vec4(mod(id, 256.0) / 255.0, mod(floor(id / 256.0), 256.0) / 255.0, floor(id / 65536.0) / 255.0, 1.0);
  }`;

function pixelsOf(canvas: HTMLCanvasElement): ImageData {
  const copy = document.createElement("canvas");
  copy.width = canvas.width;
  copy.height = canvas.height;
  const ctx = copy.getContext("2d", { willReadFrequently: true });
  if (ctx === null) throw new Error("no 2d context");
  ctx.drawImage(canvas, 0, 0);
  return ctx.getImageData(0, 0, copy.width, copy.height);
}

/** The colour and alpha of what is drawn, from the same picture on a black and on a white ground (the post stack's vignette is the same in both, so the ground pictures are measured too). */
function matte(onBlack: ImageData, onWhite: ImageData, groundBlack: ImageData, groundWhite: ImageData): ImageData {
  const out = new ImageData(onBlack.width, onBlack.height);
  const a = onBlack.data, b = onWhite.data, ga = groundBlack.data, gb = groundWhite.data, o = out.data;
  for (let i = 0; i < o.length; i += 4) {
    let gap = 0;
    let seen = 0;
    for (let c = 0; c < 3; c += 1) {
      const span = (gb[i + c] ?? 0) - (ga[i + c] ?? 0);
      if (span > 24) {
        gap += ((b[i + c] ?? 0) - (a[i + c] ?? 0)) / span;
        seen += 1;
      }
    }
    const alpha = seen === 0 ? 0 : Math.min(1, Math.max(0, 1 - gap / seen));
    o[i + 3] = Math.round(alpha * 255);
    for (let c = 0; c < 3; c += 1) {
      const ground = ga[i + c] ?? 0;
      const v = alpha < 0.02 ? 0 : ((a[i + c] ?? 0) - (1 - alpha) * ground) / alpha;
      o[i + c] = Math.min(255, Math.max(0, Math.round(v)));
    }
  }
  return out;
}

function pngOf(image: ImageData): string {
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  canvas.getContext("2d")?.putImageData(image, 0, 0);
  return canvas.toDataURL("image/png");
}

export function installShotHand(gl: WebGLRenderer, camera: PerspectiveCamera, get: () => { runtime: BlockyRuntime | null; composer: BlockyComposer | null }): () => void {
  if (!enabled) return () => undefined;
  const hands = window as unknown as { __shot?: () => Promise<LoadingShot> };
  hands.__shot = async () => {
    const { runtime, composer } = get();
    if (runtime === null || composer === null) throw new Error("no island yet");
    const scene = runtime.scene;
    const sky = scene.getObjectByName("sky");
    const bossyRoot = runtime.world.bossy.root as Object3D;
    const roots = runtime.world.roots.filter((root) => root !== sky && root !== bossyRoot);
    // Whatever else stands in the scene (the lesson strip, a flight's clouds) is not the island: it is hidden in every picture.
    const others = scene.children.filter((child) => !runtime.world.roots.includes(child) && !(child as { isLight?: boolean }).isLight);
    const old = readCamera(makePose(), camera);
    const pose = orbitPose(makePose(), loadingOrbit(runtime), LOADING_FOV);
    const oldView = camera.view === null ? null : { ...camera.view };
    camera.clearViewOffset();
    writeCamera(camera, pose);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    const clear = gl.getClearColor(new Color());
    const clearAlpha = gl.getClearAlpha();
    const show = (island: boolean, bossy: boolean, skyOn: boolean): void => {
      for (const other of others) other.visible = false;
      for (const root of roots) root.visible = island;
      bossyRoot.visible = bossy;
      if (sky) sky.visible = skyOn;
    };
    const grab = (ground: number): ImageData => {
      gl.setClearColor(ground, 1);
      composer.render(0);
      return pixelsOf(gl.domElement);
    };
    const wasVisible = new Map<Object3D, boolean>([...roots, ...others, bossyRoot, ...(sky ? [sky] : [])].map((o) => [o, o.visible]));
    try {
      show(false, false, false);
      const groundBlack = grab(0x000000);
      const groundWhite = grab(0xffffff);
      show(true, false, false);
      const islandBlack = grab(0x000000);
      const islandWhite = grab(0xffffff);
      show(false, true, false);
      const bossyBlack = grab(0x000000);
      const bossyWhite = grab(0xffffff);
      const island = matte(islandBlack, islandWhite, groundBlack, groundWhite);
      const bossy = matte(bossyBlack, bossyWhite, groundBlack, groundWhite);
      // The sky's own colours at this pose (the dome alone, down the middle of the picture), and its cloud blocks alone as a picture.
      const skyKids = sky === undefined || sky === null ? [] : [...sky.children];
      const skyWas = new Map(skyKids.map((k) => [k, k.visible]));
      const only = (keep: (o: Object3D) => boolean): void => {
        for (const kid of skyKids) kid.visible = keep(kid);
      };
      show(false, false, true);
      only((o) => ((o as { material?: { side?: number } }).material?.side ?? 0) === 1);
      const domeFrame = grab(0x000000);
      const column = (fraction: number): string => {
        const y = Math.min(domeFrame.height - 1, Math.max(0, Math.round(fraction * domeFrame.height)));
        const i = (y * domeFrame.width + Math.round(domeFrame.width / 2)) * 4;
        return `rgb(${domeFrame.data[i]},${domeFrame.data[i + 1]},${domeFrame.data[i + 2]})`;
      };
      const skyColours = [column(0.03), column(0.5), column(0.97)];
      only((o) => (o as { isInstancedMesh?: boolean }).isInstancedMesh === true);
      const cloudsBlack = grab(0x000000);
      const cloudsWhite = grab(0xffffff);
      const clouds = matte(cloudsBlack, cloudsWhite, groundBlack, groundWhite);
      for (const [kid, was] of skyWas) kid.visible = was;
      // Bossy again, 3.5 times as big (the camera looks at a part of the picture), for the page where he stands large.
      const zoom = 3.5;
      const feet = runtime.world.bossy.position.clone().project(camera);
      const cw0 = gl.domElement.width;
      const ch0 = gl.domElement.height;
      const vw = cw0 / zoom;
      const vh = ch0 / zoom;
      const cx = ((feet.x + 1) / 2) * cw0;
      const cy = ((1 - feet.y) / 2) * ch0 - vh * 0.2;
      camera.setViewOffset(cw0, ch0, cx - vw / 2, cy - vh / 2, vw, vh);
      camera.updateProjectionMatrix();
      show(false, false, false);
      const groundBlackZ = grab(0x000000);
      const groundWhiteZ = grab(0xffffff);
      show(false, true, false);
      const bigBlack = grab(0x000000);
      const bigWhite = grab(0xffffff);
      const bossyBig = matte(bigBlack, bigWhite, groundBlackZ, groundWhiteZ);
      camera.clearViewOffset();
      camera.updateProjectionMatrix();
      // The groups: world-space cells of the island, as many as fit in 250 values.
      show(true, false, false);
      const box = new Box3();
      for (const root of roots) box.expandByObject(root);
      const size = box.getSize(new Vector3());
      const width = gl.domElement.width;
      const height = gl.domElement.height;
      const target = new WebGLRenderTarget(width, height, { magFilter: NearestFilter, minFilter: NearestFilter, format: RGBAFormat, type: UnsignedByteType, depthBuffer: true });
      const material = new ShaderMaterial({ vertexShader: ID_VERTEX, fragmentShader: ID_FRAGMENT, uniforms: { uOrigin: { value: box.min.clone() }, uCell: { value: new Vector3() } } });
      const raw = new Uint8Array(width * height * 4);
      const fog = scene.fog;
      scene.fog = null;
      let cells = new Map<number, number>();
      let scale = 1;
      for (let tries = 0; tries < 12; tries += 1) {
        const side = (Math.max(size.x, size.z) / 15) * scale;
        material.uniforms.uCell.value.set(side, (size.y / 9) * scale, side);
        scene.overrideMaterial = material;
        gl.setRenderTarget(target);
        gl.setClearColor(0x000000, 0);
        gl.clear();
        gl.render(scene, camera);
        gl.setRenderTarget(null);
        scene.overrideMaterial = null;
        gl.readRenderTargetPixels(target, 0, 0, width, height, raw);
        cells = new Map();
        for (let i = 0; i < raw.length; i += 4) {
          if (raw[i + 3] === 0) continue;
          const key = (raw[i] ?? 0) + 256 * (raw[i + 1] ?? 0) + 65536 * (raw[i + 2] ?? 0);
          cells.set(key, 0);
        }
        if (cells.size <= 250) break;
        scale *= 1.15;
      }
      scene.fog = fog;
      target.dispose();
      material.dispose();
      // The cell's height decides the order (the rock first, the tree tops last): decode y from the key.
      const yOf = (key: number): number => Math.floor(key / 64) % 64;
      const keys = [...cells.keys()].sort((p, q) => yOf(p) - yOf(q) || p - q);
      keys.forEach((key, index) => cells.set(key, index + 1));
      const ids = new ImageData(width, height);
      // readRenderTargetPixels is bottom-up; the canvas is top-down.
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          const from = ((height - 1 - y) * width + x) * 4;
          const to = (y * width + x) * 4;
          let value = 0;
          if ((raw[from + 3] ?? 0) !== 0) value = cells.get((raw[from] ?? 0) + 256 * (raw[from + 1] ?? 0) + 65536 * (raw[from + 2] ?? 0)) ?? 0;
          ids.data[to] = value;
          ids.data[to + 1] = value;
          ids.data[to + 2] = value;
          ids.data[to + 3] = 255;
        }
      }
      const stand = runtime.world.bossy.position.clone().project(camera);
      return {
        width,
        height,
        island: pngOf(island),
        bossy: pngOf(bossy),
        bossyBig: pngOf(bossyBig),
        clouds: pngOf(clouds),
        ids: pngOf(ids),
        meta: {
          width,
          height,
          groups: keys.length,
          sky: skyColours,
          zoom,
          bossyFeet: [Math.round(((stand.x + 1) / 2) * width), Math.round(((1 - stand.y) / 2) * height)],
          orbit: loadingOrbit(runtime),
          box: { min: box.min.toArray(), max: box.max.toArray(), scale },
        },
      };
    } finally {
      for (const [object, visible] of wasVisible) object.visible = visible;
      gl.setClearColor(clear, clearAlpha);
      writeCamera(camera, old);
      if (oldView !== null) camera.setViewOffset(oldView.fullWidth, oldView.fullHeight, oldView.offsetX, oldView.offsetY, oldView.width, oldView.height);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld(true);
    }
  };
  return () => {
    delete hands.__shot;
  };
}
