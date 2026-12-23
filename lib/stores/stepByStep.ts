/**
 * Step by step (running code line by line): where the player is in it. One store for the button, the clipboard, the
 * wooden strip, the tag above Bossy and the field, so they always show the same step.
 *
 *   closed -> loading -> open -> closed        (a failed request: loading -> error, shown beside the button)
 *
 * The field is the page's own replay (lib/stores/playback.ts): a step moves its clock to the step's frame `i`, paused,
 * so Bossy, the crops and the tile marks stand exactly as after that frame, backwards as well. Closing puts the clock
 * back where it stood when the button was pressed. Nothing here writes the save and nothing moves the session.
 */
import { create } from "zustand";
import type { DebugTransport } from "@/lib/debug/request";
import type { DebugTrace, frameAt as FrameAt } from "@/lib/debug/trace";
import type { RunSubmissionV2, SourceFileV2 } from "@/lib/runner/contract";
import { pausePlayback, seekPlayback, usePlaybackStore } from "@/lib/stores/playback";

/** How long the button says "Getting ready..." before the kit's normal waiting state takes over. */
export const GETTING_READY_MS = 2000;
/** One step every 0.9 s while Play runs. */
export const PLAY_STEP_MS = 900;

export type StepPhase = "closed" | "loading" | "open" | "error";

export interface StepState {
  readonly phase: StepPhase;
  /** The request has taken longer than GETTING_READY_MS. */
  readonly slow: boolean;
  readonly objectiveId: string | null;
  readonly trace: DebugTrace | null;
  /** The files that ran (the repaired text when autocorrect repaired it): the code the clipboard shows. */
  readonly files: ReadonlyArray<SourceFileV2>;
  readonly index: number;
  readonly playing: boolean;
  /** The failed request's note (phase error). */
  readonly note: string | null;
}

const CLOSED: StepState = { phase: "closed", slow: false, objectiveId: null, trace: null, files: [], index: 0, playing: false, note: null };

export const useStepStore = create<StepState>()(() => CLOSED);

/** The request and the trace's reader load with the first press: they bring the run controller along, which an island page must not wait for. */
const loadDebug = () => Promise.all([import("@/lib/debug/request"), import("@/lib/debug/trace")]);
let frameAt: typeof FrameAt | null = null;

let flight: { readonly abort: AbortController; readonly timer: ReturnType<typeof setTimeout> } | null = null;
/** The clock's frame when the button was pressed, put back on close; null when no replay was attached. */
let origin: number | null = null;

function endFlight(): void {
  if (flight === null) return;
  clearTimeout(flight.timer);
  flight.abort.abort();
  flight = null;
}

/** Moves the field to the step's moment: paused, at the step's frame. */
function showField(trace: DebugTrace, index: number): void {
  const { frameCount } = usePlaybackStore.getState();
  if (frameCount === 0 || frameAt === null) return;
  pausePlayback();
  seekPlayback(frameAt(trace.steps, index, frameCount));
}

/**
 * Presses the button: asks for the debug run of `last` (the submission of the run before) and opens the clipboard when the
 * steps arrive. A second press while one is out does nothing.
 */
export async function beginStepByStep(last: RunSubmissionV2, transport: DebugTransport): Promise<void> {
  if (useStepStore.getState().phase === "loading") return;
  endFlight();
  const abort = new AbortController();
  const timer = setTimeout(() => {
    if (flight?.abort === abort) useStepStore.setState({ slow: true });
  }, GETTING_READY_MS);
  const mine = { abort, timer };
  flight = mine;
  useStepStore.setState({ ...CLOSED, phase: "loading", objectiveId: last.objectiveId });
  const [request, reader] = await loadDebug();
  frameAt = reader.frameAt;
  const outcome = await request.requestDebugTrace(last, transport, abort.signal);
  if (flight !== mine) return; // closed while the reply was on its way: dropped
  clearTimeout(timer);
  flight = null;
  if (!outcome.ok) {
    useStepStore.setState({ ...CLOSED, phase: "error", objectiveId: last.objectiveId, note: outcome.line });
    return;
  }
  const { frameCount, frameIndex } = usePlaybackStore.getState();
  origin = frameCount === 0 ? null : frameIndex;
  const files = last.files.map((file) => ({ name: file.name, content: file.content }));
  useStepStore.setState({ phase: "open", slow: false, objectiveId: last.objectiveId, trace: outcome.trace, files, index: 0, playing: false, note: null });
  showField(outcome.trace, 0);
}

/** Goes to step `n` (kept inside the trace). */
export function goToStep(n: number): void {
  const { trace, phase } = useStepStore.getState();
  if (phase !== "open" || trace === null) return;
  const index = Math.min(Math.max(Math.round(n), 0), trace.steps.length - 1);
  useStepStore.setState({ index, playing: useStepStore.getState().playing && index < trace.steps.length - 1 });
  showField(trace, index);
}

export function stepBy(direction: 1 | -1): void {
  goToStep(useStepStore.getState().index + direction);
}

export function setStepPlaying(playing: boolean): void {
  const { trace, index, phase } = useStepStore.getState();
  if (phase !== "open" || trace === null) return;
  // Play at the end starts again from the first step.
  if (playing && index >= trace.steps.length - 1) goToStep(0);
  useStepStore.setState({ playing });
}

/** Closes everything: the request in flight, the clipboard, the note; the field goes back to where it stood. */
export function closeStepByStep(): void {
  endFlight();
  const { phase, trace } = useStepStore.getState();
  if (phase === "open" && trace !== null && origin !== null && usePlaybackStore.getState().frameCount > 0) {
    pausePlayback();
    seekPlayback(Math.min(origin, usePlaybackStore.getState().frameCount - 1));
  }
  origin = null;
  useStepStore.setState(CLOSED);
}

export const selectStepOpen = (state: StepState): boolean => state.phase === "open";
