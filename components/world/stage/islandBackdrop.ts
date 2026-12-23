import type { CSSProperties } from "react";

/**
 * The sky colours (top, horizon) of each island's opening hour, as CSS colours, so the window behind the stage shows the
 * sky of the island that is about to appear while the 3D code loads and the island is built (never plain blue).
 * Plain data on purpose: the preset table in blocky/shared/timeofday.mjs imports three.js, which this file must not pull in.
 * The values are the opening presets' skyTop and skyHorizon (each island's blockyScene.ts `sky.opening`).
 */
const BACKDROP: Readonly<Record<string, readonly [string, string]>> = Object.freeze({
  "home-farm": ["#2e3f8f", "#ff9d58"],
  "market-town": ["#3d8fe8", "#ffe3c2"],
  "clockwork-workshop": ["#03060e", "#1f6a7c"],
  "harbor-warehouse": ["#16244f", "#6e8fc4"],
  "archive-tower": ["#1f6fe0", "#9fd2fb"],
  "signal-lighthouse": ["#1f6a7a", "#f2a7b5"],
  "windmill-works": ["#2b2a5e", "#f2a25c"],
  "hedge-maze": ["#050a1c", "#2f5f86"],
  observatory: ["#0e1630", "#2c3e78"],
});

/** The two sky colours of an island's opening hour (top, horizon); an unknown id gets Home Farm's. */
export function backdropColours(islandId: string | null | undefined): readonly [string, string] {
  return BACKDROP[islandId ?? ""] ?? (BACKDROP["home-farm"] as readonly [string, string]);
}

/** The gradient style for an island's own sky; an unknown id gets Home Farm's. */
export function islandBackdrop(islandId: string | null | undefined): CSSProperties {
  const [top, horizon] = backdropColours(islandId);
  return { background: `linear-gradient(to bottom, ${top}, ${horizon})` };
}
