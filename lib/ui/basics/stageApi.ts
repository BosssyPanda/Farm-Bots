/**
 * What the Basics screen needs of the 3D stage (components/world/basics/stage.mjs): the contract between the
 * screen and the stage, written down so the screen and its tests do not depend on the stage's own typings.
 */
import type { BasicsWords } from "./words";

/** One clickable 3D thing, in page pixels: the screen lays a real focusable button over it. */
export interface StageSpot {
  readonly id: string;
  readonly label: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/**
 * What a press or a key did. `say` fills {n}, {x} and {y} in the approved answers; a sort step names the wrong
 * value in say.value and a build step the place in say.at, so the screen can pick the matching wrong answer.
 */
export interface StageOutcome {
  readonly result: "right" | "wrong" | "more";
  readonly say?: Readonly<Record<string, string | number>>;
}

export interface BasicsStage {
  show(stepId: string, carry: Readonly<Record<string, unknown>>): Promise<void>;
  act(spotId: string, data?: unknown): StageOutcome;
  spots(): readonly StageSpot[];
  code(): string | null;
  /** True once the shown step's intro has ended and the step takes the player's clicks and keys. A stand-in without it is always ready. */
  ready?(): boolean;
  carry(): Readonly<Record<string, unknown>>;
  setReduced(reduced: boolean): void;
  resize(): void;
  dispose(): void;
  onChange(listener: () => void): void;
}

export interface StageOptions {
  readonly reduced: boolean;
  readonly words: BasicsWords;
}

export type CreateBasicsStage = (canvas: HTMLCanvasElement, options: StageOptions) => BasicsStage;

/** Loads the stage as its own download; the screen calls it once. */
export type StageLoader = () => Promise<CreateBasicsStage>;
