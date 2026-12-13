/**
 * Fredoka, the Foreman's kit lettering (look-samples commit 6362a5d: the kit's `--display`).
 * A variable font (weights 300 to 700), Latin only, shipped with the app (lib/ui/font-files/, SIL Open Font
 * License 1.1) and loaded with next/font/local, so a build never fetches it; the file is the one
 * next/font/google served before. Only kit screens
 * import this file; Instrument Sans comes from lib/ui/fonts.ts (its `fontVariables`).
 */
import localFont from "next/font/local";

const fredoka = localFont({
  src: [{ path: "./font-files/fredoka-latin.woff2", weight: "300 700", style: "normal" }],
  variable: "--font-fredoka",
  declarations: [{ prop: "font-family", value: "Fredoka" }],
  display: "swap",
  adjustFontFallback: "Arial",
});

/** Class name that defines --font-fredoka; put it on the kit root's parent or on the root itself. */
export const kitFontVariable: string = fredoka.variable;
