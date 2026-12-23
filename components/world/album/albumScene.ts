/**
 * The album's live scene (the owner's pick of 23 Dec 2026, "Shelf in the barn"): the inside of Home Farm's barn in the game's blocks and
 * evening light, a tall rack with 5 pages (crops, machines, skins, decorations, badges) on its boards, found things standing in full
 * colour and the others as dark shapes, a glass box with the page's gift on the last board, and Bossy (in his skin) beside the rack.
 * The camera stands close to 1 page and glides up or down to the next. Loaded on its own by the /album screen.
 */
import {
    DirectionalLight,
  Fog,
  Group,
  HemisphereLight,
  Mesh,
  NoToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PointLight,
  Scene,
  Vector3,
  WebGLRenderer,
  type BufferGeometry,
  type Material,
  type MeshLambertMaterial,
} from "three";
import { createBossy, type Bossy } from "@/components/world/blocky/bossy.mjs";
import { createDecorLayer, decorSize, type DecorLayer } from "@/components/world/blocky/decor/index.mjs";
import { createMaterials, type BlockyMaterials } from "@/components/world/blocky/materials.mjs";
import { Particles, srgb } from "@/components/world/blocky/shared/fx.mjs";
import { blendEnv, makeEnv } from "@/components/world/blocky/shared/timeofday.mjs";
import { Tweens, clamp, ease, mulberry32 } from "@/components/world/blocky/shared/util.mjs";
import { GeoBuilder, paletteColor, toGeometry } from "@/components/world/blocky/voxels.mjs";
import { itemBoxes, type ItemBox } from "@/components/world/blocky/album/items.mjs";
import { RACK, buildBoards, buildRoom } from "@/components/world/blocky/album/room.mjs";
import { albumLayout, boardYs, pageView, screenOf, type PageLayout, type PageView } from "@/components/world/blocky/album/layout.mjs";
import { createBlockyComposer, type BlockyComposer } from "@/components/world/host/blockyComposer";
import { BLOCKY_CANVAS } from "@/components/world/host/blockyCanvas";
import { createBeatHandler, createFrameWatch, type FrameWatch } from "@/components/world/host/qualityWatch";
import { settingsFor, type RenderSettings } from "@/components/world/host/qualitySettings";
import { lowerDetectedTier, selectEffectiveTier, useQualityStore } from "@/lib/stores/quality";

export const GLIDE_SECONDS = 1.2;
const MAX_STEP_SECONDS = 0.05;
const DARK = 0x2b221b;

export interface ShelfInput {
  readonly page: "crops" | "machines" | "skins" | "decorations" | "badges";
  readonly ids: readonly string[];
  readonly found: readonly boolean[];
  readonly full: boolean;
  readonly giftId: string;
  /** The gift's box has been opened already (the lid stays up). */
  readonly giftOpened: boolean;
}

export interface AlbumPoint {
  readonly id: string;
  /** Where a tag hangs: the item's centre and the board's front edge, in CSS px from the window's top left, and the item's width in px. */
  readonly x: number;
  readonly y: number;
  readonly width: number;
}

export interface AlbumLayoutOut {
  readonly page: number;
  readonly width: number;
  readonly height: number;
  readonly points: readonly AlbumPoint[];
  /** The gift box's place in px (its top middle). */
  readonly gift: { readonly x: number; readonly y: number };
}

export interface AlbumSceneOptions {
  readonly canvas: HTMLCanvasElement;
  readonly shelves: readonly ShelfInput[];
  readonly page: number;
  readonly reduced: boolean;
  readonly onLayout: (layout: AlbumLayoutOut | null) => void;
  readonly onFailed: (reason: string) => void;
}

export interface AlbumScene {
  readonly page: number;
  setShelves(shelves: readonly ShelfInput[]): void;
  goTo(page: number, instant?: boolean): void;
  /** A thing under the pointer or in focus: it turns a little (null: none). */
  highlight(page: number, id: string | null): void;
  /** Opens a full page's gift box (once: sparks and a lid); `onDone` after the lid is up. */
  openGift(page: number): void;
  hold(): void;
  frame(seconds?: number): void;
  stats(frames?: number): { readonly calls: number; readonly triangles: number; readonly msPerFrame: number };
  dispose(): void;
}

const hexOf = (n: number): string => `#${n.toString(16).padStart(6, "0")}`;
const LIN = (v: number): number => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
function colourOf(c: string | readonly number[]): string | readonly number[] {
  if (typeof c !== "string" || c[0] !== "#") return c;
  return [LIN(parseInt(c.slice(1, 3), 16) / 255), LIN(parseInt(c.slice(3, 5), 16) / 255), LIN(parseInt(c.slice(5, 7), 16) / 255)];
}
const darkRgb = colourOf(hexOf(DARK)) as readonly number[];

function disposeMaterial(material: Material | Material[]): void {
  for (const one of Array.isArray(material) ? material : [material]) one.dispose();
}

interface Scaled {
  readonly boxes: ItemBox[];
  readonly scale: number;
}

const cache = new Map<string, ReturnType<typeof itemBoxes>>();
function boxesOf(page: ShelfInput["page"], id: string): ReturnType<typeof itemBoxes> {
  const key = `${page}:${id}`;
  let hit = cache.get(key);
  if (hit === undefined) {
    hit = itemBoxes(page as "crops", id);
    cache.set(key, hit);
  }
  return hit;
}

function fitted(page: ShelfInput["page"], id: string, width: number, clear: number): Scaled {
  const item = boxesOf(page, id);
  const [w, h, d] = item.size;
  return { boxes: item.boxes, scale: Math.min((width * (page === "skins" ? 1.18 : 0.9)) / Math.max(w, 0.05), clear / Math.max(h, 0.05), page === "machines" ? 0.5 / Math.max(d, 0.05) : Infinity) };
}

export function mountAlbumScene(options: AlbumSceneOptions): AlbumScene {
  const { canvas } = options;
  const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", stencil: false });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = NoToneMapping;
  renderer.info.autoReset = false;
  renderer.setClearColor(0x2a1a10, 1);
  const scene = new Scene();
  scene.fog = new Fog(0x3a2414, 30, 90);
  const camera = new PerspectiveCamera(BLOCKY_CANVAS.fov, 1.6, 0.3, 200);
  const tweens = new Tweens();
  const materials: BlockyMaterials = createMaterials();
  const owned: BufferGeometry[] = [];
  const keep = <T extends BufferGeometry>(geometry: T): T => {
    owned.push(geometry);
    return geometry;
  };

  // ---- light: Home Farm's golden evening coming in through the door at the left, a warm lantern, a dim room ----
  const env = makeEnv();
  blendEnv(env, "golden", "golden", 1);
  // cool evening light from the door at the left (it throws the shadows), a warm lamp above the rack, brown-violet corners
  const key = new DirectionalLight(0xfff1e0, 1.4);
  key.position.set(-24, 7, 12);
  key.target.position.set(0, 8, 0);
  key.castShadow = true;
  Object.assign(key.shadow.camera, { left: -16, right: 16, top: 30, bottom: -4, near: 5, far: 90 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.03;
  const hemi = new HemisphereLight(0xb9c4e8, 0x3a2a2e, 1.55);
  const warm = new PointLight(0xffd8b0, 9, 22, 1.4);
  scene.add(key, key.target, hemi, warm);
  renderer.toneMappingExposure = 1;
  materials.shared.uBlockGain.value = 0.7;
  materials.shared.uEmissiveGain.value = 1.2;

  // ---- the room ----
  const room = buildRoom();
  const roomMesh = new Mesh(keep(toGeometry(room.arrays)), materials.block);
  roomMesh.receiveShadow = true;
  scene.add(roomMesh);
  const lamp = new PointLight(0xffc98a, 14, 14, 1.6);
  lamp.position.set(room.lamp[0], room.lamp[1], room.lamp[2] + 0.5);
  scene.add(lamp);
  // the evening behind the door: a gradient card with a hill, the silo and the sun, drawn as emissive blocks
  const sky = new Group();
  const skyBuilder = new GeoBuilder();
  const band = (y0: number, y1: number, c: number): void => skyBuilder.box(-8.4, y0, -7.6, -2.7, y1, -7.5, colourOf(hexOf(c)) as readonly number[], { emissive: 1.1 });
  band(0, 0.9, 0x4a7a3a);
  band(0.9, 1.7, 0xd9764a);
  band(1.7, 2.6, 0xf08f56);
  band(2.6, 3.6, 0xf6a45e);
  band(3.6, 4.8, 0xe08a82);
  band(4.8, 6.4, 0xb4608f);
  skyBuilder.box(-6.6, 0.9, -7.45, -5.0, 2.2, -7.35, colourOf("#3f6f35") as readonly number[], { emissive: 0.5 });
  skyBuilder.box(-4.6, 0.9, -7.45, -4.1, 2.9, -7.35, colourOf("#b4483a") as readonly number[], { emissive: 0.8 });
  skyBuilder.box(-4.68, 2.9, -7.45, -4.02, 3.3, -7.35, colourOf("#8a2c24") as readonly number[], { emissive: 0.8 });
  // the farm behind the door: Home Farm's windmill with its sails, a field strip and a lamp
  skyBuilder.box(-6.0, 0.9, -7.45, -5.3, 3.0, -7.3, colourOf("#e9dfcc") as readonly number[], { emissive: 0.7 });
  skyBuilder.box(-6.1, 3.0, -7.45, -5.2, 3.5, -7.3, colourOf("#b4583a") as readonly number[], { emissive: 0.7 });
  for (let i = -5; i <= 5; i += 1) {
    if (i === 0) continue;
    skyBuilder.box(-5.66 + i * 0.22 - 0.05, 2.9 + i * 0.22 - 0.05, -7.4, -5.66 + i * 0.22 + 0.05, 2.9 + i * 0.22 + 0.05, -7.3, colourOf("#7a5233") as readonly number[], { emissive: 0.5 });
    skyBuilder.box(-5.66 + i * 0.22 - 0.05, 2.9 - i * 0.22 - 0.05, -7.4, -5.66 + i * 0.22 + 0.05, 2.9 - i * 0.22 + 0.05, -7.3, colourOf("#7a5233") as readonly number[], { emissive: 0.5 });
  }
  skyBuilder.box(-4.2, 0.9, -7.45, -3.0, 1.1, -7.3, colourOf("#d8a84e") as readonly number[], { emissive: 0.8 });
  skyBuilder.box(-7.3, 2.1, -7.45, -6.8, 2.6, -7.35, colourOf("#fff0c4") as readonly number[], { emissive: 2.2 });
  const skyMesh = new Mesh(keep(toGeometry(skyBuilder.toArrays())), materials.block);
  sky.add(skyMesh);
  scene.add(sky);
  // dust turning in the light of the door
  const pools = { glow: new Particles(scene, 260, { glow: true }) };
  const dustRnd = mulberry32(2323);
  const dust = srgb(0xffd9a0, 1.6);
  let dustTimer = 0;

  // ---- the layout of the pages ----
  const layouts: PageLayout[] = albumLayout(options.shelves.map((shelf) => ({ page: shelf.page, ids: shelf.ids })));
  const boards = new Mesh(keep(toGeometry(buildBoards(boardYs(layouts)))), materials.block);
  boards.castShadow = true;
  boards.receiveShadow = true;
  scene.add(boards);
  const darkMaterial = materials.block.clone() as MeshLambertMaterial;
  darkMaterial.onBeforeCompile = materials.block.onBeforeCompile;
  darkMaterial.customProgramCacheKey = (): string => "album-dark";
  darkMaterial.color.set(DARK);
  const z = RACK.z;

  // ---- the things: for each page, 1 merged mesh of what is found and 1 of what is not (dark); the one pointed at stands out on its own ----
  let shelves = options.shelves;
  interface PageMeshes {
    found: Mesh | null;
    dark: Mesh | null;
  }
  const pageMeshes: PageMeshes[] = shelves.map(() => ({ found: null, dark: null }));
  const decorFound: DecorLayer = createDecorLayer({ materials });
  const decorDark: DecorLayer = createDecorLayer({ materials: { block: darkMaterial } as unknown as BlockyMaterials });
  const giftFound: DecorLayer = createDecorLayer({ materials });
  const giftDark: DecorLayer = createDecorLayer({ materials: { block: darkMaterial } as unknown as BlockyMaterials });
  for (const layer of [decorFound, decorDark, giftFound, giftDark]) {
    scene.add(layer.root);
  }
  let hover: { page: number; id: string } | null = null;
  const hoverGroup = new Group();
  scene.add(hoverGroup);
  let hoverMesh: Mesh | null = null;
  let turnT = 0;

  function addBoxes(builder: GeoBuilder, boxes: readonly ItemBox[], scale: number, cx: number, y: number, dark: boolean): void {
    for (const [x0, y0, z0, x1, y1, z1, c, e] of boxes) {
      builder.box(cx + x0 * scale, y + y0 * scale, z + z0 * scale, cx + x1 * scale, y + y1 * scale, z + z1 * scale, dark ? darkRgb : colourOf(c as string), e ? { emissive: e, warm: 1 } : dark ? {} : { emissive: 0.05 });
    }
  }
  function clearMesh(mesh: Mesh | null): void {
    if (mesh === null) return;
    scene.remove(mesh);
    mesh.geometry.dispose();
  }
  function rebuildPages(): void {
    shelves.forEach((shelf, pageIndex) => {
      const layout = layouts[pageIndex];
      const slots = pageMeshes[pageIndex];
      if (layout === undefined || slots === undefined) return;
      clearMesh(slots.found);
      clearMesh(slots.dark);
      slots.found = null;
      slots.dark = null;
      if (shelf.page === "decorations") {
        const foundItems: Array<Parameters<DecorLayer["setItems"]>[0][number]> = [];
        const darkItems: Array<Parameters<DecorLayer["setItems"]>[0][number]> = [];
        layout.rows.forEach((row) =>
          row.items.forEach((place) => {
            const index = shelf.ids.indexOf(place.id);
            const size = decorSize(place.id);
            const scale = Math.min((place.width * 0.9) / Math.max(size.w, size.d, 0.05), place.clear / Math.max(size.h, 0.05));
            // the decoration pointed at turns a little through its quarter turn on the layer (its own moving parts keep moving)
            const lifted = hover !== null && hover.page === pageIndex && hover.id === place.id;
            const entry = { id: place.id, x: place.x, z, h: place.y, turn: lifted ? 1 : 0, scale: lifted ? scale * 1.12 : scale };
            (shelf.found[index] ? foundItems : darkItems).push(entry);
          }),
        );
        decorFound.setItems(foundItems);
        decorDark.setItems(darkItems);
        return;
      }
      const found = new GeoBuilder();
      const dark = new GeoBuilder();
      let foundCount = 0;
      let darkCount = 0;
      layout.rows.forEach((row) =>
        row.items.forEach((place) => {
          if (hover !== null && hover.page === pageIndex && hover.id === place.id) return;
          const fit = fitted(shelf.page, place.id, place.width, place.clear);
          const index = shelf.ids.indexOf(place.id);
          if (shelf.found[index]) {
            addBoxes(found, fit.boxes, fit.scale, place.x, place.y, false);
            foundCount += 1;
          } else {
            addBoxes(dark, fit.boxes, fit.scale, place.x, place.y, true);
            darkCount += 1;
          }
        }),
      );
      const make = (builder: GeoBuilder): Mesh => {
        const mesh = new Mesh(keep(toGeometry(builder.toArrays())), materials.block);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = true;
        scene.add(mesh);
        return mesh;
      };
      if (foundCount > 0) slots.found = make(found);
      if (darkCount > 0) slots.dark = make(dark);
    });
    rebuildHover();
  }
  function rebuildHover(): void {
    if (hoverMesh !== null) {
      hoverGroup.remove(hoverMesh);
      hoverMesh.geometry.dispose();
      hoverMesh = null;
    }
    if (hover === null) return;
    const shelf = shelves[hover.page];
    const layout = layouts[hover.page];
    if (shelf === undefined || layout === undefined || shelf.page === "decorations") return;
    const place = layout.rows.flatMap((row) => row.items).find((entry) => entry.id === hover?.id);
    if (place === undefined) return;
    const fit = fitted(shelf.page, place.id, place.width, place.clear);
    const builder = new GeoBuilder();
    const isFound = shelf.found[shelf.ids.indexOf(place.id)] === true;
    addBoxes(builder, fit.boxes, fit.scale, 0, 0, !isFound);
    // built around its own origin (x = 0, y = 0, z = 0 shifted by z in addBoxes): move the group to the slot
    hoverMesh = new Mesh(keep(toGeometry(builder.toArrays())), materials.block);
    hoverMesh.castShadow = true;
    hoverMesh.position.set(0, 0, -z);
    hoverGroup.add(hoverMesh);
    hoverGroup.position.set(place.x, place.y, z);
    hoverMesh.position.set(0, 0, -z);
  }

  // ---- the gifts: a glass box at the right end of each page's top board, the gift inside, a lid that opens once ----
  const frames = new GeoBuilder();
  const lids: Mesh[] = [];
  const lidOpen: number[] = layouts.map(() => 0);
  const lidState: Array<"shut" | "opening" | "open"> = shelves.map((shelf) => (shelf.giftOpened ? "open" : "shut"));
  const BOX = 0.95;
  layouts.forEach((layout, index) => {
    const gx = layout.gift.x;
    const gy = layout.gift.y;
    const wood = paletteColor("plank_dark");
    const rail = 0.05;
    for (const [x, zz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      frames.box(gx + (x * BOX) / 2 - rail / 2, gy, z + (zz * BOX) / 2 - rail / 2, gx + (x * BOX) / 2 + rail / 2, gy + BOX, z + (zz * BOX) / 2 + rail / 2, wood);
    }
    frames.box(gx - BOX / 2, gy, z - BOX / 2, gx + BOX / 2, gy + 0.04, z + BOX / 2, wood);
    // 3 glass walls as thin translucent blocks are one mesh with the glass material below; the lid is its own mesh
    const lidBuilder = new GeoBuilder();
    lidBuilder.box(0, 0, 0, BOX + 0.06, 0.05, BOX + 0.06, wood);
    lidBuilder.box(BOX / 2 - 0.08, 0.05, BOX / 2 - 0.08, BOX / 2 + 0.14, 0.12, BOX / 2 + 0.14, paletteColor("brass"));
    const lid = new Mesh(keep(toGeometry(lidBuilder.toArrays())), materials.block);
    lid.castShadow = true;
    const hinge = new Group();
    hinge.position.set(gx - BOX / 2 - 0.03, gy + BOX, z - BOX / 2 - 0.03);
    lid.position.set(0, 0, 0);
    hinge.add(lid);
    scene.add(hinge);
    lids.push(lid);
    void index;
  });
  const frameMesh = new Mesh(keep(toGeometry(frames.toArrays())), materials.block);
  frameMesh.castShadow = true;
  scene.add(frameMesh);
  const glassBuilder = new GeoBuilder();
  layouts.forEach((layout) => {
    const gx = layout.gift.x;
    const gy = layout.gift.y;
    const c = paletteColor("glass");
    glassBuilder.box(gx - BOX / 2, gy + 0.04, z + BOX / 2 - 0.01, gx + BOX / 2, gy + BOX, z + BOX / 2, c);
    glassBuilder.box(gx - BOX / 2, gy + 0.04, z - BOX / 2, gx + BOX / 2, gy + BOX, z - BOX / 2 + 0.01, c);
    glassBuilder.box(gx - BOX / 2, gy + 0.04, z - BOX / 2, gx - BOX / 2 + 0.01, gy + BOX, z + BOX / 2, c);
    glassBuilder.box(gx + BOX / 2 - 0.01, gy + 0.04, z - BOX / 2, gx + BOX / 2, gy + BOX, z + BOX / 2, c);
  });
  const glassMesh = new Mesh(keep(toGeometry(glassBuilder.toArrays())), materials.glass);
  glassMesh.renderOrder = 4;
  scene.add(glassMesh);
  function rebuildGifts(): void {
    const foundItems: Array<Parameters<DecorLayer["setItems"]>[0][number]> = [];
    const darkItems: Array<Parameters<DecorLayer["setItems"]>[0][number]> = [];
    shelves.forEach((shelf, index) => {
      const layout = layouts[index];
      if (layout === undefined) return;
      const size = decorSize(shelf.giftId);
      const scale = Math.min((BOX * 0.7) / Math.max(size.w, size.d, 0.05), (BOX * 0.78) / Math.max(size.h, 0.05));
      const entry = { id: shelf.giftId, x: layout.gift.x, z, h: layout.gift.y + 0.05, turn: 0, scale };
      (shelf.full ? foundItems : darkItems).push(entry);
    });
    giftFound.setItems(foundItems);
    giftDark.setItems(darkItems);
  }

  // ---- Bossy, beside the rack, at the height of the page on show ----
  const bossy: Bossy = createBossy({ scene, materials, tweens, pools: { glow: pools.glow }, start: [5.3, 0, 1.2], reducedMotion: options.reduced });
  bossy.root.scale.setScalar(0.5);
  bossy.root.children[0]?.children.slice(4).forEach((rotor) => rotor.traverse((object) => (object.castShadow = false)));
  let faceDir = 0;
  const look = new Vector3();

  // ---- camera ----
  let aspect = 1.6;
  let size = { width: 1, height: 1 };
  let current = clamp(options.page, 0, layouts.length - 1);
  const viewOf = (page: number): PageView => pageView(layouts[page] as PageLayout, aspect);
  let from: PageView = viewOf(current);
  let to: PageView = from;
  let glide = 1;
  let layoutDue = true;
  function placeCamera(): void {
    const t = ease.inOutCubic(clamp(glide, 0, 1));
    const lerp = (a: readonly number[], b: readonly number[]): Vector3 => new Vector3(a[0] + ((b[0] ?? 0) - (a[0] ?? 0)) * t, (a[1] ?? 0) + ((b[1] ?? 0) - (a[1] ?? 0)) * t, (a[2] ?? 0) + ((b[2] ?? 0) - (a[2] ?? 0)) * t);
    camera.position.copy(lerp(from.position, to.position));
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    camera.lookAt(lerp(from.target, to.target));
  }
  function parkBossy(page: number, instant: boolean): void {
    const layout = layouts[page];
    if (layout === undefined) return;
    bossy.state.baseY = layout.centreY - 1.1;
    if (instant || options.reduced) bossy.place(RACK.half + 0.9, 0.9);
    faceDir = 0.35;
    bossy.face(faceDir);
  }
  function emitLayout(): void {
    const layout = layouts[current];
    if (layout === undefined) return;
    const view = viewOf(current);
    const points: AlbumPoint[] = layout.rows.flatMap((row) =>
      row.items.map((place) => {
        const mid = screenOf(view, aspect, [place.x, place.y - 0.14, z + RACK.depth / 2]);
        const a = screenOf(view, aspect, [place.x - place.width / 2, place.y, z]);
        const b = screenOf(view, aspect, [place.x + place.width / 2, place.y, z]);
        return { id: place.id, x: mid.x * size.width, y: mid.y * size.height, width: Math.abs(b.x - a.x) * size.width };
      }),
    );
    const g = screenOf(view, aspect, [layout.gift.x, layout.gift.y + BOX, z]);
    options.onLayout({ page: current, width: size.width, height: size.height, points, gift: { x: g.x * size.width, y: g.y * size.height } });
  }

  // ---- quality, size, loop ----
  let settings: RenderSettings = settingsFor(selectEffectiveTier(useQualityStore.getState()));
  let composer: BlockyComposer | null = null;
  let shadowsDue = true;
  function applySettings(): void {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, settings.maxDpr));
    if (key.shadow.mapSize.x !== settings.shadowSize) {
      key.shadow.mapSize.set(settings.shadowSize, settings.shadowSize);
      key.shadow.map?.dispose();
      key.shadow.map = null;
    }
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
    from = to = viewOf(current);
    glide = 1;
    layoutDue = true;
    shadowsDue = true;
  }

  const sparkColour = srgb(0xffe08a, 3.4);
  const sparkRnd = mulberry32(99);
  let clock = 0;
  let giftPage = -1;
  let giftTime = 0;
  let giftDone: (() => void) | null = null;
  function advance(dt: number): void {
    clock += dt;
    tweens.update(dt);
    materials.shared.uTime.value = clock;
    if (glide < 1) {
      glide = Math.min(1, glide + dt / GLIDE_SECONDS);
      if (glide >= 1) layoutDue = true;
    }
    placeCamera();
    // the thing pointed at turns a little, back and forth
    if (hoverMesh !== null) {
      turnT += dt;
      hoverGroup.rotation.y = options.reduced ? 0 : Math.sin(turnT * 1.8) * 0.55;
    }
    decorFound.update(dt, clock);
    giftFound.update(dt, clock);
    // lids: a gift box that is open has its lid up
    lids.forEach((lid, i) => {
      const hinge = lid.parent;
      if (hinge === null) return;
      if (lidState[i] === "open") lidOpen[i] = 1;
      else if (lidState[i] === "opening") {
        lidOpen[i] = Math.min(1, (lidOpen[i] ?? 0) + dt / 0.9);
        if (lidOpen[i] >= 1) lidState[i] = "open";
      }
      hinge.rotation.x = -(lidOpen[i] ?? 0) * 1.9;
      lid.position.set(0, 0, 0);
      hinge.position.z = z - BOX / 2 - 0.03;
    });
    if (giftPage >= 0) {
      giftTime += dt;
      const layout = layouts[giftPage];
      if (layout !== undefined && giftTime < 1.1 && !options.reduced) {
        for (let n = 0; n < 4; n += 1) pools.glow.spawn({ x: layout.gift.x + (sparkRnd() - 0.5) * 0.7, y: layout.gift.y + BOX * (0.3 + sparkRnd() * 0.5), z: z + (sparkRnd() - 0.5) * 0.5, vx: (sparkRnd() - 0.5) * 1.4, vy: 1.0 + sparkRnd() * 1.6, vz: sparkRnd() * 0.8, life: 0.9, size: 0.1, endSize: 0.02, gravity: -0.4, color: sparkColour });
      }
      if (giftTime > 1.2) {
        giftPage = -1;
        giftDone?.();
        giftDone = null;
      }
    }
    // dust turning in the beam
    dustTimer -= dt;
    if (!options.reduced && dustTimer <= 0) {
      dustTimer = 0.09;
      const t = dustRnd();
      pools.glow.spawn({ x: -5.5 + t * 8 + (dustRnd() - 0.5) * 1.2, y: 1.2 + t * 8 + (dustRnd() - 0.5) * 1.5, z: 0.2 + dustRnd() * 1.4, vx: (dustRnd() - 0.5) * 0.15, vy: (dustRnd() - 0.5) * 0.12, vz: 0, life: 6, size: 0.03, endSize: 0.03, color: dust });
    }
    if (layouts[current] !== undefined) {
      const cy = layouts[current]?.centreY ?? 0;
      warm.position.set(0.3, cy + 3.2, 2.6);
      key.position.set(-24, cy - 1, 12);
      key.target.position.set(0, cy, 0);
    }
    // Bossy hovers beside the rack at the page's height and looks at the thing pointed at, else at the row
    const layout = layouts[current];
    if (layout !== undefined) {
      const wantY = layout.centreY - 1.1;
      bossy.state.baseY += (wantY - bossy.state.baseY) * Math.min(1, dt * 4);
      {
        const visible = 2 * Math.tan((to.fov * Math.PI) / 360) * aspect * (to.dist - 0.8);
        const edge = to.target[0] + visible / 2;
        const wantX = Math.max(RACK.half + 0.55, edge - 1.15);
        bossy.state.x += (wantX - bossy.state.x) * Math.min(1, dt * 4);
      }
      bossy.state.z += (0.9 - bossy.state.z) * Math.min(1, dt * 4);
      if (hover !== null && hover.page === current) {
        const place = layout.rows.flatMap((row) => row.items).find((entry) => entry.id === hover?.id);
        if (place !== undefined) bossy.lookAt(look.set(place.x, place.y + 0.5, z));
      } else bossy.lookAt(look.set(-0.6, layout.centreY + 0.2, z));
    }
    bossy.state.idle = 0;
    bossy.state.yawGoal = faceDir;
    bossy.update(dt, clock);
    pools.glow.update(dt);
    if (layoutDue && glide >= 1) {
      layoutDue = false;
      emitLayout();
    }
  }
  function render(shadows: boolean): void {
    if (composer === null) return;
    renderer.shadowMap.needsUpdate = shadows || shadowsDue;
    shadowsDue = false;
    renderer.info.reset();
    composer.applyNight(1.1); // the grade adds +0.34 saturation for the islands; the barn is brown wood, so it is nearly cancelled
    composer.render(1 / 60);
  }

  resize();
  applySettings();
  rebuildPages();
  rebuildGifts();
  parkBossy(current, true);
  placeCamera();
  advance(0);
  for (let i = 0; i < 20; i += 1) advance(1 / 30);
  render(true);

  const watch: FrameWatch = createFrameWatch();
  watch.restart(performance.now());
  const beat = createBeatHandler(watch, {
    visible: () => document.visibilityState === "visible",
    calm: () => glide >= 1,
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
    get page() {
      return current;
    },
    setShelves(next) {
      shelves = next;
      next.forEach((shelf, i) => {
        if (shelf.giftOpened && lidState[i] === "shut") lidState[i] = "open";
      });
      rebuildPages();
      rebuildGifts();
    },
    goTo(page, instant = false) {
      const target = clamp(page, 0, layouts.length - 1);
      if (target === current && glide >= 1) return;
      const t = ease.inOutCubic(clamp(glide, 0, 1));
      const mix = (a: readonly number[], b: readonly number[]): [number, number, number] => [(a[0] ?? 0) + ((b[0] ?? 0) - (a[0] ?? 0)) * t, (a[1] ?? 0) + ((b[1] ?? 0) - (a[1] ?? 0)) * t, (a[2] ?? 0) + ((b[2] ?? 0) - (a[2] ?? 0)) * t];
      from = glide >= 1 ? to : { ...to, position: mix(from.position, to.position), target: mix(from.target, to.target) };
      current = target;
      to = viewOf(target);
      options.onLayout(null);
      hover = null;
      rebuildHover();
      if (instant || options.reduced) {
        from = to;
        glide = 1;
        layoutDue = true;
      } else glide = 0;
      parkBossy(target, instant || options.reduced === true);
    },
    highlight(page, id) {
      const next = id === null ? null : { page, id };
      if (next === null && hover === null) return;
      if (next !== null && hover !== null && hover.page === next.page && hover.id === next.id) return;
      hover = next;
      turnT = 0;
      hoverGroup.rotation.y = 0;
      rebuildPages();
    },
    openGift(page) {
      if (lidState[page] !== "shut") return;
      lidState[page] = "opening";
      giftPage = page;
      giftTime = 0;
    },
    hold() {
      stop();
    },
    frame(seconds = 0) {
      if (seconds > 0) advance(seconds);
      render(true);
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
    dispose() {
      disposed = true;
      stop();
      observer.disconnect();
      unsubscribeQuality();
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("webglcontextlost", onLost);
      composer?.dispose();
      for (const layer of [decorFound, decorDark, giftFound, giftDark]) layer.dispose();
      for (const geometry of owned) geometry.dispose();
      scene.traverse((object) => {
        const mesh = object as Mesh;
        if (mesh.material !== undefined) disposeMaterial(mesh.material);
      });
      darkMaterial.dispose();
      materials.block.dispose();
      materials.glass.dispose();
      materials.bit.dispose();
      materials.water.dispose();
      renderer.dispose();
    },
  };
}
