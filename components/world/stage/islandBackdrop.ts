import type { CSSProperties } from "react";
import sky from "./loadingSky.json";

/**
 * The sky colours (top, horizon) of each island's opening hour, as CSS colours, so the window behind the stage shows the
 * sky of the island that is about to appear while the 3D code loads and the island is built (never plain blue).
 * Plain data on purpose: the preset table in blocky/shared/timeofday.mjs imports three.js, which this file must not pull in.
 * The values are the opening presets' skyTop and skyHorizon (each island's blockyScene.ts `sky.opening`).
 */
/** The live sky's colours at the loading pose, top, middle and bottom of the picture (measured by scripts/loading/shoot.mjs). */
const SKY = sky as unknown as Readonly<Record<string, readonly [string, string, string]>>;

/** The two sky colours of an island's opening hour (top, horizon); an unknown id gets Home Farm's. */
export function backdropColours(islandId: string | null | undefined): readonly [string, string, string] {
  return SKY[islandId ?? ""] ?? (SKY["home-farm"] as readonly [string, string, string]);
}

/** The gradient style for an island's own sky; an unknown id gets Home Farm's. */
export function islandBackdrop(islandId: string | null | undefined): CSSProperties {
  const [top, middle, horizon] = backdropColours(islandId);
  return { background: `linear-gradient(to bottom, ${top}, ${middle}, ${horizon})` };
}
