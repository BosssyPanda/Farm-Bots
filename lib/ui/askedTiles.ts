/**
 * The tiles a lesson step's open question names, read from the step's own answer choices (founder pick 2026-12-22,
 * "Numbers plus frames"): a Predict step whose every choice is a tile pair such as "(2, 0)" asks where something is on its
 * field, and each of those tiles gets the orange frame with its number pair. A question about anything else (a number, a
 * word) names no tile, so no frames. Once the step is solved the frames go.
 */
import type { LessonStep } from "./lessonSteps";

/** A tile of the step's field: column x, row y. */
export interface NamedTile {
  readonly x: number;
  readonly y: number;
}

const PAIR = /^\(\s*(\d+)\s*,\s*(\d+)\s*\)$/;

/** The tiles the open question names, or null: no tile question, the step has no field of its own, or it is solved. */
export function askedTilesOf(step: Pick<LessonStep, "question" | "plot">, solved: boolean): ReadonlyArray<NamedTile> | null {
  if (solved || step.question === null || step.plot === null) return null;
  const tiles: NamedTile[] = [];
  for (const choice of step.question.choices) {
    const match = PAIR.exec(choice.text.trim());
    if (match === null) return null;
    const tile = { x: Number(match[1]), y: Number(match[2]) };
    if (tile.x < step.plot.width && tile.y < step.plot.height && !tiles.some((each) => each.x === tile.x && each.y === tile.y)) tiles.push(tile);
  }
  return tiles.length === 0 ? null : tiles;
}

/** The tile a picked answer names, when the step's question asks for tiles and the answer is one of them; else null. */
export function tileOfAnswer(step: Pick<LessonStep, "question" | "plot">, answer: string): NamedTile | null {
  const asked = askedTilesOf(step, false);
  const match = PAIR.exec(answer.trim());
  if (asked === null || match === null) return null;
  const tile = { x: Number(match[1]), y: Number(match[2]) };
  return asked.some((each) => each.x === tile.x && each.y === tile.y) ? tile : null;
}
