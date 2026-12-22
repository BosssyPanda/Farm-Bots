/**
 * The watched values at one frame of a replay (design.md change 6b, data only: nothing draws them yet). A frame's `w`
 * holds the watched values that changed since the previous stored frame, and a watch() call rides on the frame that
 * follows it, so the values "at the line that runs" are the changes of frames 0 to `index`, later ones over earlier,
 * in first-watched order (components/world/dev/WatchList.tsx reads the same frames through FarmModel).
 */
import type { WatchEntry } from "./farmFrames";
import type { Frame } from "./types";

/** Frames before `index` and the frame at it; an index past the last frame reads them all, one before the first reads none. */
export function watchesAtFrame(frames: ReadonlyArray<Pick<Frame, "w">>, index: number): ReadonlyArray<WatchEntry> {
  const seen = new Map<string, WatchEntry[1]>();
  const last = Math.min(index, frames.length - 1);
  for (let i = 0; i <= last; i += 1) {
    const changed = frames[i]?.w;
    if (changed === undefined) continue;
    for (const [name, value] of Object.entries(changed)) seen.set(name, value);
  }
  return Array.from(seen.entries());
}
