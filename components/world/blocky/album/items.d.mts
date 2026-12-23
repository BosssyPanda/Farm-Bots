/** Types for album/items.mjs. Keep in step with the implementation. */
/** [x0, y0, z0, x1, y1, z1, colour, emissive?]: a palette name, '#rrggbb' or a linear [r, g, b]. */
export type ItemBox = [number, number, number, number, number, number, string | readonly number[], (number | undefined)?];
export interface ItemBoxes {
  boxes: ItemBox[];
  /** Width, height, depth in metres. */
  size: [number, number, number];
}
/** The boxes of a crop, machine, skin or badge (not decorations: they come from decor/index.mjs). */
export function itemBoxes(page: 'crops' | 'machines' | 'skins' | 'badges', id: string): ItemBoxes;
