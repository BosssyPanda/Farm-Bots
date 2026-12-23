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
// lib/debug is loaded on the first press (a dynamic import below), not with the page: only its types are named here.
import type { DebugTransport } from "@/lib/debug/request";
import type { DebugTrace } from "@/lib/debug/trace";
import type { RunResponseV2, RunSubmissionV2, SourceFileV2 } from "@/lib/runner/contract";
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

let flight: { readonly abort: AbortController; readonly timer: ReturnType<typeof setTimeout> } | null = null;
/**
 * Where the field of a run is shown while the paper is open: the challenge page's replay by default; the player's own farm brings its own
 * (it has no replay store: it builds the field of each step itself). Nothing here writes the save.
 */
export interface StepHost {
  /** The steps are in (reply: the whole reply, for the frames it holds; null when the contract did not take it). */
  open(trace: DebugTrace, reply: RunResponseV2 | null): void;
  /** The field shows the moment of step `index`. */
  show(trace: DebugTrace, index: number): void;
  /** The paper is closed: the field goes back to where it stood. */
  close(): void;
}

function endFlight(): void {
  if (flight === null) return;
  clearTimeout(flight.timer);
  flight.abort.abort();
  flight = null;
}

/** The frame of a step, kept inside the run's frames (-1 is the start of the run). */
function frameOf(trace: DebugTrace, index: number, frameCount: number): number {
  const step = trace.steps[Math.min(Math.max(index, 0), trace.steps.length - 1)];
  return step === undefined ? -1 : Math.max(-1, Math.min(step.i, frameCount - 1));
}

/** The page's own replay (lib/stores/playback.ts): a step moves its clock to the step's frame `i`, paused; closing puts the clock back. */
const playbackHost: StepHost = {
  open() {
    const { frameCount, frameIndex } = usePlaybackStore.getState();
    origin = frameCount === 0 ? null : frameIndex;
  },
  show(trace, index) {
    const { frameCount } = usePlaybackStore.getState();
    if (frameCount === 0) return;
    pausePlayback();
    seekPlayback(frameOf(trace, index, frameCount));
  },
  close() {
    if (origin !== null && usePlaybackStore.getState().frameCount > 0) {
      pausePlayback();
      seekPlayback(Math.min(origin, usePlaybackStore.getState().frameCount - 1));
    }
    origin = null;
  },
};

let host: StepHost = playbackHost;
/** The clock's frame when the button was pressed, put back on close; null when no replay was attached. */
let origin: number | null = null;

/** The frame a step stands at, for a host that builds its own field from the reply's frames. */
export { frameOf as stepFrame };

/**
 * Presses the button: asks for the debug run of `last` (the submission of the run before) and opens the clipboard when the
 * steps arrive. A second press while one is out does nothing.
 */
export async function beginStepByStep(last: RunSubmissionV2, transport: DebugTransport, where: StepHost = playbackHost): Promise<void> {
  if (useStepStore.getState().phase === "loading") return;
  endFlight();
  const abort = new AbortController();
  const timer = setTimeout(() => {
    if (flight?.abort === abort) useStepStore.setState({ slow: true });
  }, GETTING_READY_MS);
  const mine = { abort, timer };
  flight = mine;
  useStepStore.setState({ ...CLOSED, phase: "loading", objectiveId: last.objectiveId });
  const { requestDebugTrace } = await import("@/lib/debug/request");
  const outcome = await requestDebugTrace(last, transport, abort.signal);
  if (flight !== mine) return; // closed while the reply was on its way: dropped
  clearTimeout(timer);
  flight = null;
  if (!outcome.ok) {
    useStepStore.setState({ ...CLOSED, phase: "error", objectiveId: last.objectiveId, note: outcome.line });
    return;
  }
  host = where;
  host.open(outcome.trace, outcome.reply);
  const files = last.files.map((file) => ({ name: file.name, content: file.content }));
  useStepStore.setState({ phase: "open", slow: false, objectiveId: last.objectiveId, trace: outcome.trace, files, index: 0, playing: false, note: null });
  host.show(outcome.trace, 0);
}

/** Goes to step `n` (kept inside the trace). */
export function goToStep(n: number): void {
  const { trace, phase } = useStepStore.getState();
  if (phase !== "open" || trace === null) return;
  const index = Math.min(Math.max(Math.round(n), 0), trace.steps.length - 1);
  useStepStore.setState({ index, playing: useStepStore.getState().playing && index < trace.steps.length - 1 });
  host.show(trace, index);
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
  const { phase } = useStepStore.getState();
  if (phase === "open") host.close();
  host = playbackHost;
  origin = null;
  useStepStore.setState(CLOSED);
}

export const selectStepOpen = (state: StepState): boolean => state.phase === "open";
