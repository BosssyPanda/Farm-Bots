/**
 * The app shell's numbers, validated (tokens.json layout.shell; provisional: the founder rules
 * on mockups): the default panel arrangement, the chrome height, the floating panels' inset and
 * gap, and one z-index per layer. Its own module, so the screens that read colours from
 * tokens.ts do not load the theme generator.
 */
import { deriveShell, type DerivedShell } from "./theme.mjs";
import tokens from "./tokens.json";

export const shell: DerivedShell = deriveShell(tokens.layout);
