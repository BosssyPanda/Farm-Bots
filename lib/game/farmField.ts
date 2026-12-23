/*
 * The size of the player's own field (owner, 23 Dec 2026: 6 by 4 at the start, then 8 by 6, 10 by 8 and 12 by 8 as challenges open
 * them). `unlocks.fieldLevel` says which size is open; growFarm gives the saved field that size: every crop stays on its tile (tile
 * (0, 0) is the top left corner and never moves), the new tiles are empty. Pure, idempotent, never makes a field smaller.
 */
import { FARM_FIELD_SIZES } from "@/content/economy/params";
import { emptyTiles } from "@/lib/save/schema";
import type { Save } from "@/lib/save/types";

export function growFarm(save: Save): Save {
  const size = FARM_FIELD_SIZES[save.unlocks.fieldLevel];
  const { width, height, tiles } = save.farm;
  if (size === undefined || (width >= size.width && height >= size.height)) return save;
  const w = Math.max(width, size.width);
  const h = Math.max(height, size.height);
  const grown = emptyTiles(w, h).map((empty, index) => {
    const x = index % w;
    const y = Math.floor(index / w);
    return x < width && y < height ? (tiles[y * width + x] ?? empty) : empty;
  });
  return { ...save, farm: { ...save.farm, width: w, height: h, tiles: grown } };
}
