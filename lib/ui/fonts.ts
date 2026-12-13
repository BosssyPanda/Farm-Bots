/**
 * Every web font (AGENTS.md 6.4), loaded with next/font/google: Next downloads the
 * files at build time and serves them from our own origin, so the browser never
 * contacts a font CDN. Each family sets a CSS variable; lib/design/theme.mjs
 * builds the font stacks on them.
 *
 * The root layout puts `fontVariables` on <html> (phase 2). Until then the
 * /dev/ui gallery puts it on its own root.
 *
 * Pixelify Sans and JetBrains Mono keep v1's options exactly: v1's page uses them
 * until the cutover. JetBrains Mono is shared: its --font-mono variable is also
 * the design system's code font.
 */
import { Fraunces, Instrument_Sans, JetBrains_Mono, Pixelify_Sans } from "next/font/google";

/** v1 display font, unchanged until the cutover. */
const pixelify = Pixelify_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-display",
  display: "swap",
});

/** v1 code font and the design system's code font (tokens.json type.code: 400). */
const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-mono",
  display: "swap",
});

/** Design system display font (tokens.json type.display: 600). */
const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["600"],
  variable: "--font-fraunces",
  display: "swap",
});

/** Design system UI font (tokens.json type.ui: 400, 600). */
const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  weight: ["400", "600"],
  variable: "--font-instrument-sans",
  display: "swap",
});

/**
 * JetBrains Mono's family name as next/font hashed it (the --font-mono family): the clipboard's Monaco
 * takes it as its fontFamily, so the editor and the static code view use the very same font face.
 */
export const codeFontFamily: string = jetbrainsMono.style.fontFamily;

/** Class names that define all four font variables; put them on <html> or a .ds root. */
export const fontVariables: string = [pixelify, jetbrainsMono, fraunces, instrumentSans]
  .map((font) => font.variable)
  .join(" ");
