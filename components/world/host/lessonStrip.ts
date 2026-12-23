/**
 * The lesson strip: while a lesson step is open on an island that has no farm field, the host stands a row of tiles of the step's own
 * size on the island, Bossy starts on tile (0, 0), and every run with frames and no call plays there exactly as on Home Farm (fly,
 * plant, grow, harvest, dip; replayDriver.ts through replayWorldOf). A run with a call, and any run once a challenge is open, goes on
 * to the island's own stage; closing the strip puts Bossy back where the island keeps him. The island's stage module is wrapped, not
 * edited (blockyRuntime.ts). The strip is one bed mesh, one crop mesh and one small particle pool under one group, freed with the island.
 * The camera frames the strip through ctx.field (shared/camera.mjs D4). Look: shared/lessonStrip.mjs.
 */
import { Group, Mesh, type InstancedMesh, type Material, type Scene } from "three";
import { createField } from "@/components/world/blocky/bits.mjs";
import { create as createHarvestPool } from "@/components/world/blocky/farm/harvestPool.mjs";
import { HARVEST_BOXES, HARVEST_STYLE, createHarvestShow } from "@/components/world/blocky/farm/harvestShow.mjs";
import { Particles, srgb } from "@/components/world/blocky/shared/fx.mjs";
import { buildStrip } from "@/components/world/blocky/shared/lessonStrip.mjs";
import { Emitter, ease, mulberry32, type Tweens } from "@/components/world/blocky/shared/util.mjs";
import { toGeometry } from "@/components/world/blocky/voxels.mjs";
import type { WorldContext } from "@/components/world/blocky/world.mjs";
import type { PlotSize } from "@/lib/sim/types";
import { replayWorldOf } from "./blockyReplay";
import type { IslandReply, IslandStage, IslandWorld } from "./islandScene";
import { createReplayDriver, type ReplayClock, type ReplayDriver } from "./replayDriver";
import { routeOf, samePlot, stripFrameOf, type StripPlace } from "./stripDecision";

/** The block island's materials the strip draws with (every island world carries them; IslandWorld does not name them). */
interface DrawMaterials {
  readonly block: Material;
  readonly bit: Material;
}

export interface LessonStripParts {
  readonly scene: Scene;
  readonly ctx: WorldContext;
  readonly world: IslandWorld;
  readonly tweens: Tweens;
  readonly islandId: string;
  readonly place: StripPlace;
  readonly reduced: boolean;
  /** Cancels a victory loop waiting or under way and lowers Bossy's arms. */
  resetVictory(): void;
  /** Back to the field close-up after a run (a cut under reduced motion). */
  returnToField(reduced: boolean): void;
}

export interface LessonStrip {
  /** The island's stage with the strip in front of it. */
  wrap(inner: IslandStage): IslandStage;
  /** A lesson step is open with this field (null: a challenge or no screen: the strip is gone and Bossy is home). */
  hold(plot: PlotSize | null): void;
  /** Each tick, after the tweens: the strip's crops and dust. */
  update(dt: number): void;
  /** True while the strip is standing. */
  readonly shown: boolean;
  /** Crops are in the air or the count stands over Bossy: the frame loop goes on. */
  readonly busy: boolean;
  free(): void;
}

const BLOCK_METRES = 0.5;
const DROP_METRES = 3;
const DROP_SECONDS = 0.5;
/** The harvest cart's line, metres in front of the last row: clear of the box's front board. */
const CART_AHEAD = 1.1;
/** From the ground to the middle of Bossy's head, metres. */
const HEAD_UP = 2.2;
const DUST = srgb(0xd8c3a0);
const DUST_DARK = srgb(0x8b6142);
const SPROUT = srgb(0xb8f08a, 1.6);
const SPARKLE = srgb(0xffd27a, 3.6);

function materialsOf(world: IslandWorld): DrawMaterials {
  const materials = (world as { materials?: Partial<DrawMaterials> }).materials;
  if (materials?.block === undefined || materials.bit === undefined) throw new TypeError("the island's world has no block and bit materials, so the lesson strip cannot be drawn");
  return { block: materials.block, bit: materials.bit };
}

/** One strip, built for one frame; replaced as a whole when the step's size changes. */
interface Built {
  readonly bed: Mesh;
  readonly crops: ReturnType<typeof createField>;
}

export function createLessonStrip(parts: LessonStripParts): LessonStrip {
  const { scene, ctx, world, tweens, place } = parts;
  // The motion setting at the last run sync (the settings can change while the island stays mounted); at first, the runtime's own.
  let reduced = parts.reduced;
  const materials = materialsOf(world);
  const bossy = world.bossy;
  const home = { x: bossy.state.x, z: bossy.state.z, baseY: bossy.state.baseY };
  const root = new Group();
  root.name = "lesson-strip";
  root.visible = false;
  scene.add(root);
  // The crops stand in a group of half-metre blocks, as createField draws them.
  const blocks = new Group();
  blocks.scale.setScalar(BLOCK_METRES);
  root.add(blocks);
  const dust = new Particles(root as unknown as Scene, 60);
  const rnd = mulberry32(0x5712);
  // The harvest's show, the same one as on Home Farm: crops burst out and land in a cart in front of the box.
  const harvestPool = createHarvestPool(materials.bit, HARVEST_BOXES);
  harvestPool.mesh.position.y = place.y;
  root.add(harvestPool.mesh);
  const harvest = createHarvestShow({ style: HARVEST_STYLE, cartZ: 0, draw: (boxes) => harvestPool.draw(boxes), onTone: (streak) => ctx.audio.play("pluck", { step: streak - 1 }) });
  let harvesting = false;
  // ctx.field for the camera and the replay: this object, changed in place.
  // ownNumbers: the planter box paints its own numbers on its front board; a second set (the tile numbers of play/field-looks) must not appear.
  const frame: { x0: number; z0: number; cols: number; rows: number; y?: number; ownNumbers: true } = { x0: place.x0, z0: place.z0, cols: 0, rows: 0, ownNumbers: true };
  const bus = new Emitter();
  let built: Built | null = null;
  let driver: ReplayDriver | null = null;
  let plot: PlotSize | null = null;
  let freed = false;

  const centre = (c: number, r: number): { x: number; z: number } => ({ x: place.x0 + c + 0.5, z: place.z0 + r + 0.5 });

  function puff(x: number, z: number, count: number, spread: number): void {
    for (let i = 0; i < count; i += 1) {
      dust.spawn({
        x: x + (rnd() - 0.5) * spread,
        y: place.y + 0.12,
        z: z + (rnd() - 0.5) * spread,
        vx: (rnd() - 0.5) * 2.4,
        vy: 1.2 + rnd() * 1.4,
        vz: (rnd() - 0.5) * 2.4,
        life: 0.5,
        size: 0.1,
        endSize: 0.04,
        gravity: 9,
        spin: 6,
        color: i % 2 === 0 ? DUST : DUST_DARK,
      });
    }
  }

  function dropIn(): void {
    if (reduced || built === null) return;
    root.position.y = DROP_METRES;
    tweens.to(root.position, { y: 0 }, {
      duration: DROP_SECONDS,
      ease: ease.outBack,
      onDone: () => {
        if (frame.cols === 0) return;
        for (let c = 0; c < frame.cols; c += 2) puff(place.x0 + c + 0.5, place.z0 + frame.rows + 0.2, 3, 0.8);
      },
    });
  }

  function dropBuilt(): void {
    if (built === null) return;
    built.bed.removeFromParent();
    built.bed.geometry.dispose();
    built.crops.mesh.removeFromParent();
    built.crops.mesh.geometry.dispose();
    built.crops.mesh.dispose();
    built = null;
  }

  function lay(next: PlotSize): void {
    const laid = stripFrameOf(place, next);
    dropBuilt();
    const { builder, soilTop } = buildStrip(laid);
    // y: the soil's height, so the field looks (orange and pale frames, see-through crops) sit on the soil of the box, not inside it.
    Object.assign(frame, { x0: laid.x0, z0: laid.z0, cols: laid.cols, rows: laid.rows, y: soilTop });
    const bed = new Mesh(toGeometry(builder.toArrays()), materials.block);
    bed.name = "lesson-strip-bed";
    bed.castShadow = true;
    bed.receiveShadow = true;
    bed.userData.noPick = true;
    root.add(bed);
    const crops = createField(materials.bit, { bx0: laid.x0 / BLOCK_METRES, bz0: laid.z0 / BLOCK_METRES, cols: laid.cols, rows: laid.rows, y: soilTop / BLOCK_METRES }, tweens);
    blocks.add(crops.mesh);
    built = { bed, crops };
    plot = next;
  }

  function show(next: PlotSize): void {
    const opening = !root.visible;
    if (opening || !samePlot(plot, next)) lay(next);
    if (opening) {
      root.visible = true;
      root.position.y = 0;
      ctx.field = frame;
      bossy.place(centre(0, 0).x, centre(0, 0).z);
      bossy.state.baseY = place.y;
      driver = createReplayDriver(replayWorldOf({ bus, world: { bossy, crops: cropsOf() }, field: frame, setPlot, onIdle: () => parts.resetVictory(), onReady }));
      dropIn();
    } else {
      ctx.field = frame;
    }
  }

  function cropsOf(): { grow(c: number, r: number, stage: number): void; preset(stageAt: (c: number, r: number) => number): void } {
    return {
      grow: (c, r, stage) => built?.crops.grow(c, r, stage),
      // A field laid anew (a run starts, the run is put away): the cart of the last run goes too.
      preset: (stageAt) => {
        harvest.clear();
        built?.crops.preset(stageAt);
      },
    };
  }

  function setPlot(next: PlotSize): void {
    if (!samePlot(plot, next)) lay(next);
  }

  function onReady(isReduced: boolean): void {
    parts.resetVictory();
    parts.returnToField(isReduced);
  }

  const offs = [
    bus.on("run:start", () => {
      harvest.clear();
      built?.crops.clear();
    }),
    bus.on("tile:plant", ({ c, r, x, z }: { c: number; r: number; x: number; z: number }) => {
      built?.crops.plant(c, r);
      puff(x, z, 6, 0.4);
      dust.spawn({ x, y: place.y + 0.4, z, vy: 0.6, life: 0.3, size: 0.34, endSize: 0.02, color: SPROUT });
    }),
    bus.on("tile:harvest", ({ c, r, x, z }: { c: number; r: number; x: number; z: number }) => {
      if (built?.crops.take(c, r) !== true) return;
      harvest.setCartZ(frame.z0 + frame.rows + CART_AHEAD);
      harvest.harvest({ x, z, crop: "WHEAT" });
      for (let i = 0; i < 5; i += 1) dust.spawn({ x: x + (rnd() - 0.5) * 0.5, y: place.y + 0.6 + rnd() * 0.4, z: z + (rnd() - 0.5) * 0.5, vy: 1.4 + rnd() * 0.8, life: 0.5, size: 0.14, endSize: 0.04, color: SPARKLE });
    }),
  ];

  function hide(): void {
    if (!root.visible) return;
    root.visible = false;
    root.position.y = 0;
    harvest.clear();
    dropBuilt();
    plot = null;
    driver = null;
    ctx.field = undefined;
    bossy.place(home.x, home.z);
    bossy.state.baseY = home.baseY;
    parts.resetVictory();
  }

  let open = false;
  return {
    wrap(inner) {
      return {
        sync(clock: ReplayClock, reply: IslandReply | null, now: number, isReduced: boolean, call: boolean): void {
          reduced = isReduced;
          if (routeOf(open) === "strip" && driver !== null && plot !== null) {
            driver.sync(clock, now, isReduced, call);
            return;
          }
          inner.sync(clock, reply, now, isReduced, call);
        },
        get busy(): boolean {
          return inner.busy;
        },
        // The island's own stage draws a database task's tables; the strip never does, so the call goes straight on.
        showSql: inner.showSql === undefined ? undefined : (view, isReduced) => inner.showSql?.(view, isReduced),
      };
    },
    hold(next) {
      open = next !== null;
      if (next === null) hide();
      else show(next);
    },
    update(dt) {
      if (!root.visible) {
        harvesting = false;
        return;
      }
      harvesting = harvest.update(dt, [bossy.state.x, bossy.state.baseY - place.y + HEAD_UP, bossy.state.z], ctx.camera.quaternion);
      built?.crops.update();
      dust.update(dt);
    },
    get shown() {
      return root.visible;
    },
    get busy() {
      return harvesting;
    },
    free() {
      if (freed) throw new Error("the lesson strip was already freed");
      freed = true;
      for (const off of offs) off();
      dropBuilt();
      harvestPool.dispose();
      // Particles keeps its InstancedMesh as `mesh` (fx.mjs); the type file does not list it.
      const dustMesh = (dust as unknown as { readonly mesh: InstancedMesh }).mesh;
      dustMesh.geometry.dispose();
      (dustMesh.material as Material).dispose();
      dustMesh.dispose();
      root.removeFromParent();
    },
  };
}
