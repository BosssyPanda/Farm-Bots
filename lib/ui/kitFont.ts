/**
 * Fredoka, the Foreman's kit lettering (look-samples commit 6362a5d: the kit's `--display`).
 * A variable font, latin only, served from our own origin by next/font/google. Only kit screens
 * import this file; Instrument Sans comes from lib/ui/fonts.ts (its `fontVariables`).
 */
import { Fredoka } from "next/font/google";

const fredoka = Fredoka({
  subsets: ["latin"],
  variable: "--font-fredoka",
  display: "swap",
});

/** Class name that defines --font-fredoka; put it on the kit root's parent or on the root itself. */
export const kitFontVariable: string = fredoka.variable;
