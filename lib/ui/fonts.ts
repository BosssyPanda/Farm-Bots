/**
 * Every web font (AGENTS.md 6.4), shipped with the app in lib/ui/font-files/ and loaded with next/font/local:
 * the browser never contacts a font CDN and a build never fetches fonts over the network. The files are the
 * Latin files next/font/google served before (the same bytes), under the SIL Open Font License 1.1
 * (lib/ui/font-files/README.md). Each family sets a CSS variable; lib/design/theme.mjs builds the font stacks
 * on them.
 *
 * The root layout puts `fontVariables` on <html> (phase 2). Until then the /dev/ui gallery puts it on its own
 * root.
 *
 * Pixelify Sans and JetBrains Mono keep v1's options exactly: v1's page uses them until the cutover. JetBrains
 * Mono is shared: its --font-mono variable is also the design system's code font. Each loaded weight gets its
 * own face on the family's one file, as next/font/google declared them, so an unloaded weight still resolves
 * to the nearest loaded one.
 */
import localFont from "next/font/local";

/** v1 display font, unchanged until the cutover. */
const pixelify = localFont({
  src: [
    { path: "./font-files/pixelify-sans-latin.woff2", weight: "400", style: "normal" },
    { path: "./font-files/pixelify-sans-latin.woff2", weight: "500", style: "normal" },
    { path: "./font-files/pixelify-sans-latin.woff2", weight: "600", style: "normal" },
    { path: "./font-files/pixelify-sans-latin.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-display",
  declarations: [{ prop: "font-family", value: "Pixelify Sans" }],
  display: "swap",
  adjustFontFallback: "Arial",
});

/** v1 code font and the design system's code font (tokens.json type.code: 400). */
const jetbrainsMono = localFont({
  src: [
    { path: "./font-files/jetbrains-mono-latin.woff2", weight: "400", style: "normal" },
    { path: "./font-files/jetbrains-mono-latin.woff2", weight: "500", style: "normal" },
    { path: "./font-files/jetbrains-mono-latin.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-mono",
  declarations: [{ prop: "font-family", value: "JetBrains Mono" }],
  display: "swap",
  adjustFontFallback: "Arial",
});

/** Design system display font (tokens.json type.display: 600). */
const fraunces = localFont({
  src: [
    { path: "./font-files/fraunces-latin.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-fraunces",
  declarations: [{ prop: "font-family", value: "Fraunces" }],
  display: "swap",
  adjustFontFallback: "Times New Roman",
});

/** Design system UI font (tokens.json type.ui: 400, 600). */
const instrumentSans = localFont({
  src: [
    { path: "./font-files/instrument-sans-latin.woff2", weight: "400", style: "normal" },
    { path: "./font-files/instrument-sans-latin.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-instrument-sans",
  declarations: [{ prop: "font-family", value: "Instrument Sans" }],
  display: "swap",
  adjustFontFallback: "Arial",
});

/**
 * JetBrains Mono's family name as next/font/local hashed it (the --font-mono family): the clipboard's Monaco
 * takes it as its fontFamily, so the editor and the static code view use the very same font face.
 */
export const codeFontFamily: string = jetbrainsMono.style.fontFamily;

/** Class names that define all four font variables; put them on <html> or a .ds root. */
export const fontVariables: string = [pixelify, jetbrainsMono, fraunces, instrumentSans]
  .map((font) => font.variable)
  .join(" ");
