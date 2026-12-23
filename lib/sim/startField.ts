/**
 * A field before its run: its size and the crops that already stand there. A lesson step (its own field) and a challenge on the field (its
 * shown test's field) hand it to the stage, so what the task talks about can be seen before Run is pressed (2026-12-24: "Swap the crops on
 * the first 2 tiles" opened on an empty field).
 */
import { CROP_GROW_TICKS, type GrowingCrop } from "./crops";
import { emptyStart, type PlotSize, type StartFrame, type TileState } from "./types";

/** A crop that stands on the field before the first action: ripe, or just planted. */
export interface StartCrop {
  readonly x: number;
  readonly y: number;
  readonly crop: GrowingCrop;
  readonly ripe: boolean;
}

export interface StartField extends PlotSize {
  readonly crops?: ReadonlyArray<StartCrop>;
}

/** The field as a run's own start frame has it: a ripe crop was planted its grow ticks ago. */
export function startFrameOf(field: StartField): StartFrame {
  const crops = field.crops ?? [];
  if (crops.length === 0) return emptyStart(field);
  const d: Record<string, TileState> = {};
  for (const { x, y, crop, ripe } of crops) d[`${x},${y}`] = { crop, plantedAt: ripe ? -CROP_GROW_TICKS[crop] : 0, moisture: 0 };
  return { ...emptyStart(field), d };
}

/** Two fields that look the same have the same text. */
export function fieldKey(field: StartField): string {
  const crops = (field.crops ?? []).map(({ x, y, crop, ripe }) => `${x}.${y}.${crop}${ripe ? "" : "'"}`);
  return [`${field.width}x${field.height}`, ...crops].join(" ");
}
