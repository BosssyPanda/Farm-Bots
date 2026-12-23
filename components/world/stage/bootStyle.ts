import type { IslandId } from "@/fixtures/engine/first-pass/types";

/** The name sign's look (the loading page and its first moment in the HTML share it): inline styles only. The board is as wide as its name. */
export const SIGN = {
  position: "absolute",
  left: "2.2vw",
  bottom: "6vh",
  padding: "clamp(14px, 1.7vw, 30px) clamp(20px, 2.4vw, 42px)",
  boxSizing: "border-box",
  border: "4px solid #6b4528",
  borderRadius: 8,
  background:
    "linear-gradient(#95623a 0 33.3%, #6b4528 33.3% calc(33.3% + 3px), #8d5c36 calc(33.3% + 3px) 66.6%, #6b4528 66.6% calc(66.6% + 3px), #855631 calc(66.6% + 3px))",
  boxShadow: "0 8px 0 rgba(43, 29, 20, 0.28)",
} as const;
export const POST = { position: "absolute", left: "18%", bottom: -34, width: 14, height: 34, background: "#6b4528" } as const;

/** The name as a picture (public/loading/<island>/name.webp, drawn with the game's own Fredoka by scripts/loading/names.mjs): no font to wait for. */
/** The pictures' sizes in px. All 9 are drawn with the same letter size, so 1 scale fits them all, and the board has its size before the picture is there. */
const NAME_SIZE: Readonly<Record<IslandId, readonly [number, number]>> = {
  "home-farm": [618, 87],
  "market-town": [713, 92],
  "clockwork-workshop": [1165, 116],
  "harbor-warehouse": [1042, 91],
  "archive-tower": [799, 91],
  "signal-lighthouse": [995, 116],
  "windmill-works": [862, 92],
  "hedge-maze": [673, 115],
  observatory: [714, 116],
};
export function nameStyle(islandId: IslandId): Readonly<Record<string, string>> {
  const [width, height] = NAME_SIZE[islandId];
  return {
    display: "block",
    width: `clamp(${Math.round(width * 0.28)}px, ${(width * 0.0273).toFixed(2)}vw, ${Math.round(width * 0.5)}px)`,
    height: "auto",
    aspectRatio: `${width} / ${height}`,
    filter: "drop-shadow(0 4px 0 #2b1d14)",
  };
}
export const NAILS: ReadonlyArray<{ readonly left?: number; readonly right?: number; readonly top?: number; readonly bottom?: number }> = [
  { left: 12, top: 12 },
  { right: 12, top: 12 },
  { left: 12, bottom: 12 },
  { right: 12, bottom: 12 },
];
export const NAIL = { position: "absolute", width: 9, height: 9, borderRadius: "50%", background: "#2b1d14" } as const;
