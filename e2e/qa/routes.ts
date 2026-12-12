/**
 * The single route list for e2e/qa/smoke.pw.ts: every page the game serves gets
 * the same smoke check, one line per route. Later waves add the app routes
 * (kind "app"), one line each; the play lead names the paths.
 * A route listed before its page exists fails the smoke check on purpose.
 */

/** v1: the old cockpit at "/" until cutover. dev: tools under /dev, 404 in production. app: the game's screens. */
export type RouteKind = "v1" | "dev" | "app";

export interface SmokeRoute {
  path: string;
  kind: RouteKind;
  /** At 800x600 the page shows [data-fb-notice="narrow-viewport"] instead of the game ([ui] builds it for app routes). */
  narrowNotice: boolean;
  note?: string;
}

export const ROUTES: readonly SmokeRoute[] = [
  { path: "/", kind: "v1", narrowNotice: false, note: "v1 cockpit until cutover" },
  { path: "/dev/playback", kind: "dev", narrowNotice: false, note: "[world] playback harness" },
  { path: "/dev/ui", kind: "dev", narrowNotice: false, note: "[ui] component gallery" },
  { path: "/dev/world", kind: "dev", narrowNotice: false, note: "[world] Home Farm scene" },
  { path: "/title", kind: "app", narrowNotice: true, note: "[ui] title, the landing route" },
  { path: "/map", kind: "app", narrowNotice: true, note: "[ui] World Map overlay on [world]'s map scene" },
  { path: "/island/home-farm", kind: "app", narrowNotice: true, note: "[ui] island view, first SL island" },
  { path: "/island/observatory", kind: "app", narrowNotice: true, note: "[ui] island view, an HL island" },
  { path: "/settings", kind: "app", narrowNotice: true, note: "[ui] settings" },
];
