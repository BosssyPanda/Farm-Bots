/** The name sign's look (the loading page and its first moment in the HTML share it): inline styles only. */
export const SIGN = {
  position: "absolute",
  left: "2.2vw",
  bottom: "6vh",
  width: "clamp(200px, 20vw, 380px)",
  aspectRatio: "380 / 104",
  display: "grid",
  placeItems: "center",
  boxSizing: "border-box",
  border: "4px solid #6b4528",
  borderRadius: 8,
  background:
    "linear-gradient(#95623a 0 33.3%, #6b4528 33.3% calc(33.3% + 3px), #8d5c36 calc(33.3% + 3px) 66.6%, #6b4528 66.6% calc(66.6% + 3px), #855631 calc(66.6% + 3px))",
  boxShadow: "0 8px 0 rgba(43, 29, 20, 0.28)",
} as const;
export const NAME = {
  margin: 0,
  color: "#faf4e6",
  fontFamily: 'FbBoot, var(--font-fredoka), "Fredoka", ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif',
  fontWeight: 700,
  fontSize: "clamp(22px, 2.6vw, 48px)",
  letterSpacing: "0.02em",
  lineHeight: 1,
  whiteSpace: "nowrap",
  textShadow: "0 4px 0 #2b1d14",
} as const;
export const POST = { position: "absolute", left: "18%", bottom: -34, width: 14, height: 34, background: "#6b4528" } as const;

/** The name as a picture (public/loading/<island>/name.webp, drawn with the game's own Fredoka by scripts/loading/names.mjs): no font to wait for. */
export const NAME_IMG = { display: "block", height: "46%", width: "auto", filter: "drop-shadow(0 4px 0 #2b1d14)" } as const;
export const NAILS: ReadonlyArray<{ readonly left?: number; readonly right?: number; readonly top?: number; readonly bottom?: number }> = [
  { left: 12, top: 12 },
  { right: 12, top: 12 },
  { left: 12, bottom: 12 },
  { right: 12, bottom: 12 },
];
export const NAIL = { position: "absolute", width: 9, height: 9, borderRadius: "50%", background: "#2b1d14" } as const;
