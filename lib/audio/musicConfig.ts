/**
 * The game music's defaults, one line each (founder answer line 159, "On by default, quiet, shuffled (rec)").
 */
export type MusicOrder = "shuffle" | "fixed";

/** Music starts on the player's first click or key unless they turn it off in Settings. */
export const MUSIC_ON_BY_DEFAULT = true;
/** The music volume a new player starts with, 0 to 1 (Settings, Sound, Music). */
export const MUSIC_DEFAULT_VOLUME = 0.3;
/** "shuffle": every song once in a random order, a new order each time round; "fixed": the list order. */
export const MUSIC_ORDER: MusicOrder = "shuffle";
