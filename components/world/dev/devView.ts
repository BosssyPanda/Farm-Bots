/**
 * What /dev/world shows, from its `?island=` parameter: one of the nine islands (by registry id), the World
 * Map (`map`), or nothing at all for any other value. An unknown value is reported, never swapped for a default.
 */
import { ISLAND_IDS, isIslandId, type IslandId } from "@/components/world/islands/registry";

export const ISLAND_PARAM = "island";
export const MAP_VIEW = "map";
/** `?nowebgl=1` forces the 2D fallbacks on the dev pages, as if WebGL were off. */
export const NO_WEBGL_PARAM = "nowebgl";

export type DevView =
  | { readonly kind: "island"; readonly id: IslandId }
  | { readonly kind: "map" }
  | { readonly kind: "unknown"; readonly value: string };

/** Without the parameter: the first island in unlock order. */
export const DEFAULT_DEV_VIEW: DevView = Object.freeze({ kind: "island", id: ISLAND_IDS[0] });

export function parseDevView(value: string | null): DevView {
  if (value === null) return DEFAULT_DEV_VIEW;
  if (value === MAP_VIEW) return { kind: "map" };
  if (isIslandId(value)) return { kind: "island", id: value };
  return { kind: "unknown", value };
}

/** The parameter value that opens this view. */
export function devViewValue(view: DevView): string {
  if (view.kind === "island") return view.id;
  return view.kind === "map" ? MAP_VIEW : view.value;
}
