/*
 * A farm run's reply as the steps the 3D farm plays (components/world/blocky/farm/farm.d.mts) and the field it ends on. Pure.
 *
 * The replay frames give the drone's moves, plants, waterings and harvests in order; the gaps between their ticks are the
 * program resting; crops grow on the clock (half ticks, 2 for each tick at full speed, ripe at twice the crop's grow ticks).
 * The steps are for the eyes only: the field the run ENDED on (run.farm.field, what the save keeps) always wins. `finalField`
 * is that field, and `disagreement` counts the tiles where the steps, replayed on the start field, end somewhere else; the
 * screen settles the 3D farm onto the final field when the show ends, so a disagreement is never seen as a wrong field.
 */
import { tileViewOf, stageFor } from "@/components/world/blocky/farm/farm.mjs";
import type { FarmField, FarmStage, FarmStep, FarmTileView } from "@/components/world/blocky/farm/farm.mjs";
import type { FarmCropId } from "@/components/world/blocky/farm/farm.mjs";
import { farmPay } from "@/lib/game/farmPay";
import type { FarmPart, RunResponseV2 } from "@/lib/runner/contract";

/** A saved or replied tile: the crop is a name here (the save keeps any string). */
interface TileLike {
  readonly crop: string | null;
  readonly plantedAt: number;
  readonly growth: number;
  readonly moisture: number;
}

/** The ticks each drone action costs (contract.ts, Frame.t): the rest of a gap between 2 frames is the program resting. */
const COST: Readonly<Record<string, number>> = { move: 1, plant: 2, harvest: 2, water: 2, scan: 0, rest: 1 };

/** The bonus the 3D farm draws: the engine's "group" is the farm's "gourd", clovers show as "clover", "unpaid" and anything unknown show none (an unknown thing never breaks a run). */
function bonusOf(bonus: string | null, plus: number | undefined): "checkerboard" | "row" | "strip" | "clover" | "gourd" | null {
  if (bonus === "checkerboard" || bonus === "row" || bonus === "strip") return bonus;
  if (bonus === "group") return "gourd";
  return plus !== undefined && plus > 0 ? "clover" : null;
}

export interface FarmPlay {
  readonly steps: readonly FarmStep[];
  /** The field the run ended on, as the farm draws it. */
  readonly finalField: FarmField;
  /** Tiles where replaying the steps on the start field does not end like `finalField` (0 when the reply is whole). */
  readonly disagreement: number;
}

export function fieldViewOf(field: { readonly width: number; readonly height: number; readonly tiles: ReadonlyArray<TileLike> }): FarmField {
  return { width: field.width, height: field.height, tiles: field.tiles.map((tile) => tileViewOf(tile)) };
}

interface Live {
  crop: FarmCropId | null;
  plantedAt: number;
  stage: FarmStage;
}

/** The steps of a finished farm run, or null when the reply holds no farm part (the run did not end ok). `golden`: the index in the run's harvests of its golden crop (lib/game/goldenCrop.ts). */
export function farmPlayOf(response: RunResponseV2, start: { readonly tick: number; readonly width: number; readonly height: number; readonly tiles: ReadonlyArray<TileLike> }, golden: number | null = null): FarmPlay | null {
  const run = response.run;
  const farm: FarmPart | undefined = run?.farm;
  if (run === null || run === undefined || farm === undefined) return null;
  const { width } = start;
  const live: Live[] = start.tiles.map((tile) => ({ crop: tile.crop as FarmCropId | null, plantedAt: tile.plantedAt, stage: stageFor(tile.crop as FarmCropId, tile.growth) }));
  const steps: FarmStep[] = [];
  const spent = new Set<number>();
  let before = start.tick;
  const growth = (tile: Live, t: number): FarmStage => (tile.crop === null ? 0 : stageFor(tile.crop, 2 * Math.max(0, t - tile.plantedAt)));
  const grow = (t: number): void => {
    const changed: { x: number; y: number; stage: FarmStage }[] = [];
    live.forEach((tile, index) => {
      if (tile.crop === null) return;
      const stage = growth(tile, t);
      if (stage !== tile.stage) {
        tile.stage = stage;
        changed.push({ x: index % width, y: Math.floor(index / width), stage });
      }
    });
    if (changed.length > 0) steps.push({ kind: "grow", t, tiles: changed });
  };
  for (const frame of run.frames) {
    if (frame.a === "end") continue;
    const who = (frame as { who?: number }).who;
    if (who !== undefined && who > 0) {
      // A tractor's frame (the Tractor Bench): the tractor of row who - 1 is at x; its harvests and plants change the field but are not Bossy's moves.
      steps.push({ kind: "tractors", t: frame.t, rows: [{ row: who - 1, x: frame.x, stopped: false }] });
      if (frame.a === "harvest") {
        const index = farm.harvests.findIndex((event, at) => !spent.has(at) && event.x === frame.x && event.y === frame.y && event.t === frame.t);
        if (index >= 0) {
          spent.add(index);
          const event = farm.harvests[index]!;
          live[frame.y * width + frame.x] = { crop: null, plantedAt: 0, stage: 0 };
          steps.push({ ...({ kind: "harvest", t: frame.t, x: frame.x, y: frame.y, crop: event.crop as FarmCropId, coins: farmPay({ harvests: [event], packs: [], deals: [] }).coins, ...(index === golden && { golden: true as const }), bonus: bonusOf(event.bonus, event.plus) } as const), who } as FarmStep);
        }
      }
      continue;
    }
    const cost = COST[frame.a] ?? 0;
    if (frame.t - before > cost && (frame.a === "move" || frame.a === "plant" || frame.a === "harvest" || frame.a === "water")) {
      for (let t = before + 1; t <= frame.t - cost; t += 1) {
        steps.push({ kind: "rest", t });
        grow(t);
      }
    }
    before = frame.t;
    if (frame.a === "move") {
      steps.push({ kind: "move", t: frame.t, x: frame.x, y: frame.y });
    } else if (frame.a === "plant") {
      const tile = frame.d[`${frame.x},${frame.y}` as `${number},${number}`];
      if (tile !== undefined && tile.crop !== "NONE") {
        const index = frame.y * width + frame.x;
        live[index] = { crop: tile.crop as FarmCropId, plantedAt: tile.plantedAt, stage: 0 };
        steps.push({ kind: "plant", t: frame.t, x: frame.x, y: frame.y, crop: tile.crop as FarmCropId });
      }
    } else if ((frame.a as string) === "rest") {
      steps.push({ kind: "rest", t: frame.t });
    } else if (frame.a === "water") {
      const tiles = Object.entries(frame.d);
      if (tiles.length > 1) {
        // a Sprinkler Post pulse lists its tiles
        steps.push({ kind: "sprinkler", t: frame.t, x: frame.x, y: frame.y });
      } else {
        const tile = frame.d[`${frame.x},${frame.y}` as `${number},${number}`];
        steps.push({ kind: "water", t: frame.t, x: frame.x, y: frame.y, moisture: tile?.moisture ?? 40 });
      }
    } else if ((frame.a as string) === "shuffle") {
      // the Sorting Shelf swaps 2 melons: d holds both tiles
      const spots = Object.keys(frame.d).map((key) => key.split(",").map(Number) as [number, number]).sort((a, b) => a[0] - b[0]);
      if (spots.length === 2) steps.push({ kind: "shelf", t: frame.t, swap: [spots[0]![0], spots[1]![0]], row: spots[0]![1] });
    } else if (frame.a === "pack") {
      const pack = farm.packs.find((entry) => entry.t === frame.t);
      if (pack !== undefined) steps.push({ kind: "pack", t: frame.t, crops: pack.crops, packs: pack.packs, coins: farmPay({ harvests: [], packs: [pack], deals: [] }).coins });
    } else if (frame.a === "harvest") {
      const index = farm.harvests.findIndex((event, at) => !spent.has(at) && event.x === frame.x && event.y === frame.y && event.t === frame.t);
      if (index >= 0) {
        spent.add(index);
        const event = farm.harvests[index]!;
        live[frame.y * width + frame.x] = { crop: null, plantedAt: 0, stage: 0 };
        steps.push({ kind: "harvest", t: frame.t, x: frame.x, y: frame.y, crop: event.crop as FarmCropId, coins: farmPay({ harvests: [event], packs: [], deals: [] }).coins, ...(index === golden && { golden: true as const }), bonus: bonusOf(event.bonus, event.plus) });
      }
    }
    grow(frame.t);
  }
  // The machines that pay without a crop or a pack: the silo, the price board and the crate stacker.
  for (const deal of farm.deals ?? []) {
    const coins = farmPay({ harvests: [], packs: [], deals: [deal] }).coins;
    if (deal.what === "silo") steps.push({ kind: "silo", t: deal.t, bins: [deal.count] });
    else if (deal.what === "board") steps.push({ kind: "board", t: deal.t, look: 0, sold: deal.count > 0, coins });
    else if (deal.what === "stacker") steps.push({ kind: "stacker", t: deal.t, action: "push", crate: deal.count });
  }
  steps.sort((a, b) => a.t - b.t); // stable: steps of one tick keep their order
  const finalField = fieldViewOf(farm.field);
  return { steps, finalField, disagreement: disagreementOf(start, steps, finalField) };
}

/** How many tiles end differently when only the steps are replayed on the start field (crop present or not). */
export function disagreementOf(start: { readonly width: number; readonly height: number; readonly tiles: ReadonlyArray<TileLike> }, steps: readonly FarmStep[], finalField: FarmField): number {
  const crops: (string | null)[] = start.tiles.map((tile) => tile.crop);
  for (const step of steps) {
    if (step.kind === "plant") crops[step.y * start.width + step.x] = step.crop;
    if (step.kind === "harvest") crops[step.y * start.width + step.x] = null;
  }
  let different = 0;
  finalField.tiles.forEach((tile: FarmTileView, index) => {
    if ((tile.crop ?? null) !== (crops[index] ?? null)) different += 1;
  });
  return different;
}
