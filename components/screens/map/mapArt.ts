/**
 * The World Map picture's data (the owner's pick "Climbing arc", 22 Dec): where each island's picture sits in the
 * 1440 x 900 design frame, the clouds, the mist and the path of stones, and where each label goes. The island
 * pictures (public/map/<id>-1440.webp and -2160.webp) were taken from the real block worlds at one camera and one
 * golden light, island by island on a clear background; ISLAND_ART holds each one's box in the frame (the numbers
 * the picture tool measured). Pure: no React, no DOM.
 */
import type { IslandId } from "@/fixtures/engine/first-pass/types";
import type { ScreenAnchor } from "@/components/world/map/mapCamera";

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

/** A layer picture's box in the frame and the pixel widths of its two files (written by the picture tool). */
export interface LayerArt {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly px1: number;
  readonly px2: number;
}

/* LAYER_DATA_BEGIN */
export const LAYERS: Readonly<Record<"clouds" | "stones", LayerArt>> = {
  clouds: { x: 0, y: 238, w: 1440, h: 662, px1: 1440, px2: 2160 },
  stones: { x: 222.7, y: 208.7, w: 1009, h: 581, px1: 1009, px2: 1514 },
};
/* LAYER_DATA_END */

/** The part of the frame that holds the islands and signs: the view shows this, centred, the sky fills the rest. */
const CONTENT = { x: 10, y: 150, w: 1320, h: 750 } as const;
/** Free of island signs at the top (the floating bar signs), CSS px from the window's top edge. */
export const TOP_FREE_PX = 76;
/** A little air around the content. */
const FIT = 0.97;

/**
 * The scale and shift that fit the islands into the view and centre them. `reserve` is what the top of the view must
 * keep free (TOP_FREE_PX less what already lies above the view).
 */
export function frameFit(width: number, height: number, reserve: number = TOP_FREE_PX): { scale: number; x: number; y: number } {
  const scale = Math.min(width / CONTENT.w, (height - reserve) / CONTENT.h) * FIT;
  return {
    scale,
    x: (width - CONTENT.w * scale) / 2 - CONTENT.x * scale,
    y: reserve + (height - reserve - CONTENT.h * scale) / 2 - CONTENT.y * scale,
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

/** The room one sign takes, CSS px: the sign hangs centred in it, its top at the box's top (the ropes reach above). */
export const SIGN_BOX = Object.freeze({ width: 248, height: 52 } as const);

/**
 * Where each sign hangs in the frame: its centre x and its top y, as in the approved picture (every sign under its
 * island, none over another island's sign or a landmark).
 */
const SIGN_AT: Readonly<Record<IslandId, { readonly x: number; readonly y: number }>> = {
  "home-farm": { x: 226, y: 846 },
  "market-town": { x: 556, y: 850 },
  "clockwork-workshop": { x: 851, y: 831 },
  "harbor-warehouse": { x: 1136, y: 786 },
  "archive-tower": { x: 1180, y: 557 },
  "signal-lighthouse": { x: 878, y: 569 },
  "windmill-works": { x: 581, y: 540 },
  "hedge-maze": { x: 340, y: 325 },
  "observatory": { x: 659, y: 298 },
};

/** Each sign's anchor in the world view (placeLabel puts the SIGN_BOX around it and clamps it 16 px inside the view). */
export function pictureAnchors(view: { readonly width: number; readonly height: number }, reserve: number = TOP_FREE_PX): Readonly<Record<IslandId, ScreenAnchor>> {
  const { scale, x: offsetX, y: offsetY } = frameFit(view.width, view.height, reserve);
  const anchors = {} as Record<IslandId, ScreenAnchor>;
  for (const id of PATH_ORDER) {
    anchors[id] = { x: offsetX + SIGN_AT[id].x * scale, y: offsetY + SIGN_AT[id].y * scale, visible: true };
  }
  return anchors;
}
