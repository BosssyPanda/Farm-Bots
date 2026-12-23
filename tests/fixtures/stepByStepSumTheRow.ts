/*
 * HAND-WRITTEN FIXTURE (not an engine reply): the trace of the program of the approved picture "Sum the Row",
 * on tiles 7, 8, 5, 6, 4, written to the agreed border ($S/orders/runner-border.md) until the engine half's recorded
 * reply exists. The frame indexes `i` are a guess too: one frame per farm call (a scan or a move).
 * Only tests and picture scripts read it; the game never does.
 */
import type { DebugStep, DebugTrace } from "@/lib/debug/trace";

export const SUM_THE_ROW_CODE = ["int total = 0;", "for (int x = 0; x < 5; x++) {", "    total = total + drone.scan().moisture();", "    drone.moveEast();", "}"].join("\n");

const TILES = [7, 8, 5, 6, 4];
const base = { f: 0, d: 0, m: "Strategy.run" } as const;

function build(): DebugStep[] {
  const steps: DebugStep[] = [
    { ...base, l: 1, k: "set", v: [{ n: "total", to: "0" }], i: -1 },
    { ...base, l: 2, k: "set", v: [{ n: "x", to: "0" }], i: -1 },
    { ...base, l: 2, k: "test", t: { q: "x < 5", as: "0 < 5", a: true }, i: -1 },
  ];
  let total = 0;
  let frame = -1;
  TILES.forEach((tile, x) => {
    const was = total;
    total += tile;
    frame += 1; // the scan
    steps.push({ ...base, l: 3, k: "set", v: [{ n: "total", to: String(total), ...(x === 0 ? {} : { was: String(was) }) }], r: [{ q: "drone.scan().moisture()", a: String(tile) }], i: frame });
    frame += 1; // the move
    steps.push({ ...base, l: 4, k: "call", r: [{ q: "drone.moveEast()", a: "true" }], i: frame });
    steps.push({ ...base, l: 2, k: "test", v: [{ n: "x", to: String(x + 1), was: String(x) }], t: { q: "x < 5", as: `${x + 1} < 5`, a: x + 1 < 5 }, i: frame });
  });
  steps.push({ ...base, l: 5, k: "end", i: frame });
  return steps;
}

export const SUM_THE_ROW_TRACE: DebugTrace = { steps: build(), more: false };
