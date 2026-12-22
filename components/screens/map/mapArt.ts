/**
 * The World Map picture's data (the owner's pick "Climbing arc", 22 Dec): where each island's picture sits in the
 * 1440 x 900 design frame, the clouds, the mist and the path of stones, and where each label goes. The island
 * pictures (public/map/<id>-1440.webp and -2160.webp) were taken from the real block worlds at one camera and one
 * golden light, island by island on a clear background; ISLAND_ART holds each one's box in the frame (the numbers
 * the picture tool measured). Pure: no React, no DOM.
 */
import type { IslandId } from "@/fixtures/engine/first-pass/types";
import { MAP_LABEL_BOX, type ScreenAnchor } from "@/components/world/map/mapCamera";

export const FRAME_W = 1440;
export const FRAME_H = 900;
/** The glide to a clicked island: at most 0.9 s, then its page opens. */
export const GLIDE_MS = 880;

export interface IslandArt {
  /** The picture's box in the frame. */
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  /** The centre of the island's solid mass across the frame (a stray islet moves the box's middle, not this). */
  readonly cx: number;
  /** Pixel widths of the two files, for srcset. */
  readonly px1: number;
  readonly px2: number;
  /** Bobbing: seconds per cycle and a start offset, so the islands never move together. */
  readonly seconds: number;
  readonly phase: number;
}

/* ART_DATA_BEGIN */
export const ISLAND_ART: Readonly<Record<IslandId, IslandArt>> = {
  "home-farm": { x: 12, y: 566, w: 453, h: 334, cx: 221.1, px1: 453, px2: 680, seconds: 5.40, phase: 0.0 },
  "market-town": { x: 284, y: 620, w: 462, h: 280, cx: 550.1, px1: 462, px2: 693, seconds: 6.50, phase: 1.7 },
  "clockwork-workshop": { x: 670, y: 598, w: 423, h: 238, cx: 846.1, px1: 423, px2: 635, seconds: 7.60, phase: 3.4 },
  "harbor-warehouse": { x: 957, y: 600, w: 314, h: 241, cx: 1129.6, px1: 314, px2: 471, seconds: 5.95, phase: 5.1 },
  "archive-tower": { x: 992, y: 367, w: 332, h: 224, cx: 1172.9, px1: 332, px2: 498, seconds: 7.05, phase: 6.8 },
  "signal-lighthouse": { x: 644, y: 372, w: 491, h: 298, cx: 881.6, px1: 491, px2: 737, seconds: 5.40, phase: 8.5 },
  "windmill-works": { x: 439, y: 343, w: 279, h: 217, cx: 577.2, px1: 279, px2: 418, seconds: 6.50, phase: 10.2 },
  "hedge-maze": { x: 205, y: 183, w: 279, h: 158, cx: 337.7, px1: 279, px2: 418, seconds: 7.60, phase: 11.9 },
  observatory: { x: 533, y: 160, w: 248, h: 147, cx: 654.9, px1: 248, px2: 372, seconds: 5.95, phase: 13.6 },
};
/* ART_DATA_END */

/** The part of the frame that holds the islands (x 10 to 1330, y 140 to 890): the view shows this, centred below the top bar. */
const CONTENT = { x: 10, y: 140, w: 1320, h: 750 } as const;
/** The top bar's height over the world view, CSS px. */
const BAR_PX = 64;
/** A little air around the content. */
const FIT = 0.97;

/** The scale and shift that fit the islands into the view, below the top bar and centred; the sky fills what is left. */
export function frameFit(width: number, height: number): { scale: number; x: number; y: number } {
  const scale = Math.min(width / CONTENT.w, (height - BAR_PX) / CONTENT.h) * FIT;
  return {
    scale,
    x: (width - CONTENT.w * scale) / 2 - CONTENT.x * scale,
    y: BAR_PX + (height - BAR_PX - CONTENT.h * scale) / 2 - CONTENT.y * scale,
  };
}

/** The island order along the path: 1 to 9. */
export const PATH_ORDER: readonly IslandId[] = [
  "home-farm",
  "market-town",
  "clockwork-workshop",
  "harbor-warehouse",
  "archive-tower",
  "signal-lighthouse",
  "windmill-works",
  "hedge-maze",
  "observatory",
];

/** How thick the mist over a closed island is (the nearer islands get less). */
export const MISTS: Readonly<Record<IslandId, number>> = {
  "home-farm": 0,
  "market-town": 0.12,
  "clockwork-workshop": 0.14,
  "harbor-warehouse": 0.18,
  "archive-tower": 0.26,
  "signal-lighthouse": 0.3,
  "windmill-works": 0.34,
  "hedge-maze": 0.38,
  observatory: 0.4,
};

/** Mist blocks over the lower part of an island's box, as fractions of it: x, y, width, height. */
export const MIST_BLOCKS: readonly (readonly [number, number, number, number])[] = [
  [0.04, 0.58, 0.44, 0.13],
  [0.4, 0.66, 0.5, 0.15],
  [0.16, 0.46, 0.3, 0.11],
  [0.58, 0.52, 0.34, 0.11],
];

export interface Cloud {
  readonly x: number;
  readonly y: number;
  /** Blocks inside the cloud: x, y, width, height in frame px. */
  readonly blocks: readonly (readonly [number, number, number, number])[];
  readonly seconds: number;
  readonly phase: number;
}

const puff = (w: number): Cloud["blocks"] => [
  [0, 14, w, 22],
  [w * 0.12, 0, w * 0.4, 22],
  [w * 0.5, 6, w * 0.36, 18],
];

/** Blocky clouds that stay clear of the islands' fronts: none stands between the camera and an island. */
export const CLOUDS: readonly Cloud[] = [
  { x: 40, y: 330, blocks: puff(190), seconds: 70, phase: 12 },
  { x: 380, y: 520, blocks: puff(260), seconds: 90, phase: 40 },
  { x: 700, y: 330, blocks: puff(220), seconds: 80, phase: 5 },
  { x: 1020, y: 250, blocks: puff(200), seconds: 75, phase: 30 },
  { x: 1230, y: 560, blocks: puff(210), seconds: 85, phase: 20 },
  { x: 120, y: 90, blocks: puff(170), seconds: 95, phase: 50 },
  { x: 880, y: 90, blocks: puff(230), seconds: 88, phase: 8 },
  { x: 1180, y: 110, blocks: puff(180), seconds: 78, phase: 33 },
  { x: 560, y: 840, blocks: puff(300), seconds: 100, phase: 60 },
  { x: 1050, y: 840, blocks: puff(260), seconds: 92, phase: 15 },
];

export interface Stone {
  readonly x: number;
  readonly y: number;
  readonly size: number;
  /** The first leg, from Home Farm on, shows the way: bright. */
  readonly first: boolean;
}

const STONE_GAP_PX = 34;

/** The island's land centre in the frame. */
function landCentre(id: IslandId): { x: number; y: number } {
  const art = ISLAND_ART[id];
  return { x: art.cx, y: art.y + art.h * 0.45 };
}

/** Where the path leaves an island: on its land, a third of the way out toward the next one, so the stones show in the gap. */
function edgeToward(id: IslandId, other: { x: number; y: number }): { x: number; y: number } {
  const art = ISLAND_ART[id];
  const centre = landCentre(id);
  const dx = other.x - centre.x;
  const dy = other.y - centre.y;
  const length = Math.hypot(dx, dy) || 1;
  const reach = Math.min(art.w * 0.4, length * 0.45);
  return { x: centre.x + (dx / length) * reach, y: centre.y + (dy / length) * reach * 0.7 };
}

/** Diamond stones along a gentle arc from island to island, 1 to 9; they run behind the islands. */
export function pathStones(): readonly Stone[] {
  const stones: Stone[] = [];
  for (let leg = 0; leg < PATH_ORDER.length - 1; leg++) {
    const a = landCentre(PATH_ORDER[leg]);
    const b = landCentre(PATH_ORDER[leg + 1]);
    const from = edgeToward(PATH_ORDER[leg], b);
    const to = edgeToward(PATH_ORDER[leg + 1], a);
    const bend = { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - 30 };
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    const count = Math.max(2, Math.round(length / STONE_GAP_PX));
    for (let step = 1; step < count; step++) {
      const t = step / count;
      const u = 1 - t;
      stones.push({
        x: u * u * from.x + 2 * u * t * bend.x + t * t * to.x,
        y: u * u * from.y + 2 * u * t * bend.y + t * t * to.y,
        size: leg === 0 ? 13 : 10,
        first: leg === 0,
      });
    }
  }
  return stones;
}

/** Islands whose label stands higher (frame px), where the island below would otherwise sit under it. */
const LABEL_LIFT: Readonly<Partial<Record<IslandId, number>>> = { "signal-lighthouse": 75, "archive-tower": 25, "clockwork-workshop": 20 };

/**
 * Each island's label anchor in the world view: the frame is scaled to fit the view and centred (MapPicture.frameFit),
 * the label's top edge sits 30 px above the picture's bottom (less LABEL_LIFT) and its centre under the island, so the labels
 * never cover the islands' tops. placeLabel clamps the result 16 px inside the view.
 */
export function pictureAnchors(view: { readonly width: number; readonly height: number }): Readonly<Record<IslandId, ScreenAnchor>> {
  const { scale, x: offsetX, y: offsetY } = frameFit(view.width, view.height);
  const anchors = {} as Record<IslandId, ScreenAnchor>;
  for (const id of PATH_ORDER) {
    const art = ISLAND_ART[id];
    anchors[id] = {
      x: offsetX + art.cx * scale,
      y: offsetY + (art.y + art.h - (LABEL_LIFT[id] ?? 0)) * scale - 30 - MAP_LABEL_BOX.top,
      visible: true,
    };
  }
  return anchors;
}

