/*
 * The field of the player's own farm at one moment of a run, built from the run's start and its frames. Pure.
 *
 * Step by step on the farm walks a program line by line, forward and back; the 3D farm has no replay store, so the field of step n
 * is made here from the field the run started on (run.start) and the frames up to the step's frame `i`: a plant, a harvest or a
 * watering writes the tile it names (frame.d), crops grow on the farm's own clock (half ticks: 2 for each tick, ripe at twice the
 * crop's grow ticks, which `tileViewOf` turns into a stage). The frame list ends with an end frame that carries the whole field,
 * so the last moment is exactly the field the run ended on. Moisture between 2 actions is the last one an action saw.
 */
import { tileViewOf } from "@/components/world/blocky/farm/farm.mjs";
import type { FarmField } from "@/components/world/blocky/farm/farm.mjs";
import type { Frame, StartFrame } from "@/lib/runner/contract";

/** One place: where Bossy stands. */
export interface StandAt {
  readonly x: number;
  readonly y: number;
}

interface Cell {
  crop: string | null;
  plantedAt: number;
  moisture: number;
}

function cellsOf(start: StartFrame): Cell[] {
  const cells: Cell[] = [];
  for (let y = 0; y < start.height; y += 1) {
    for (let x = 0; x < start.width; x += 1) {
      const tile = start.d[`${x},${y}` as `${number},${number}`];
      cells.push(tile === undefined || tile.crop === "NONE" ? { crop: null, plantedAt: 0, moisture: tile?.moisture ?? 0 } : { crop: tile.crop, plantedAt: tile.plantedAt, moisture: tile.moisture });
    }
  }
  return cells;
}

/**
 * The field after frame `index` (-1: before the first frame). `startTick` is the farm's clock when the run began (the saved field's
 * tick): it is the moment of index -1. A frame of another machine (`who`) changes the field like any other; only Bossy's own
 * frames move him.
 */
export function fieldAtFrame(start: StartFrame, frames: ReadonlyArray<Frame>, index: number, startTick: number): FarmField {
  const cells = cellsOf(start);
  const last = Math.min(index, frames.length - 1);
  for (let at = 0; at <= last; at += 1) {
    const frame = frames[at];
    if (frame === undefined) break;
    for (const [key, tile] of Object.entries(frame.d ?? {})) {
      const [x, y] = key.split(",").map(Number) as [number, number];
      const cell = cells[y * start.width + x];
      if (cell === undefined || tile === undefined) continue;
      cell.crop = tile.crop === "NONE" ? null : tile.crop;
      cell.plantedAt = tile.crop === "NONE" ? 0 : tile.plantedAt;
      cell.moisture = tile.moisture;
    }
  }
  const clock = last < 0 ? startTick : (frames[last]?.t ?? startTick);
  return {
    width: start.width,
    height: start.height,
    tiles: cells.map((cell) => tileViewOf({ crop: cell.crop, growth: cell.crop === null ? 0 : 2 * Math.max(0, clock - cell.plantedAt), moisture: cell.moisture })),
  };
}

/** Where Bossy stands after frame `index`: the place of his own last frame, or where the run began. */
export function standAtFrame(start: StartFrame, frames: ReadonlyArray<Frame>, index: number): StandAt {
  for (let at = Math.min(index, frames.length - 1); at >= 0; at -= 1) {
    const frame = frames[at] as (Frame & { who?: number }) | undefined;
    if (frame !== undefined && frame.a !== "end" && (frame.who === undefined || frame.who === 0)) return { x: frame.x, y: frame.y };
  }
  return { x: start.x, y: start.y };
}
