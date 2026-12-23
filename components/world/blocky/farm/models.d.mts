/** [cx, y0, cz, sx, sy, sz, colour, sway] of one crop at a stage (0 to 3), in a tile of 1 m. */
export function CROP_BOXES(crop: string, stage: number, number?: number): ReadonlyArray<ReadonlyArray<number>>;
/** [x0, y0, z0, x1, y1, z1, paletteName] boxes of one machine, in machine-local metres. */
export function machineStatic(id: string, farm: { readonly width: number; readonly height: number }): ReadonlyArray<ReadonlyArray<number | string>>;
/** Where each machine stands, in world metres, and the turn about y (models.mjs). */
export const MACHINE_AT: Readonly<Record<string, { readonly x: number; readonly z: number; readonly ry: number }>>;
