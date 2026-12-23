/*
 * One farm run from Run to the saved result, with no React: the player's own farm page drives it. Pure of the DOM; the run API is
 * reached through the transport it is given.
 *
 *   idle -> running (the engine works) -> playing (the reply is in, the farm acts it out) -> idle (written)
 *
 * What it promises (the owner's page, 23 Dec 2026):
 *   - a second Run while a run is under way is refused (no second request, no second pay);
 *   - a run that ended well is written into the save ONCE: when the show ends, when "Skip to the end" is pressed, or when the
 *     player leaves the page during the show (leave());
 *   - a program that does not start or crashes writes nothing but the program text: the old field, the clock and the coins stay,
 *     and the usual note is shown;
 *   - what the run will pay is worked out before the show (on a copy of the save), so the page can say it while the farm plays.
 */
import { applyFarmRunResponse, farmSubmission } from "@/lib/game/farm";
import type { FarmRunOutcome } from "@/lib/game/coins";
import { goldenHarvest } from "@/lib/game/goldenCrop";
import { rollover } from "@/lib/game/day";
import { INFRA_NETWORK, INFRA_REPLY, infraError, parseRunReply, runApiResponse, RUNNER_BUSY_MESSAGE, type RunResponseV2 } from "@/lib/runner/contract";
import type { Save, SavedCode } from "@/lib/save/types";
import { farmRunAction } from "./farmRun";
import { farmPlayOf, type FarmPlay } from "./farmSteps";
import { runNote, type RunNote } from "./runNote";
import type { RunTransport } from "./runController";
import type { SaveStore } from "./saveStore";

export type FarmPhase = "idle" | "running" | "playing";

export interface FarmState {
  readonly phase: FarmPhase;
  /** The steps and the final field of the run being shown; null otherwise. */
  readonly play: FarmPlay | null;
  /** What the run in `play` will pay (known before the show); null otherwise. */
  readonly pending: FarmRunOutcome | null;
  /** The crops harvested in the run in `play`. */
  readonly crops: number;
  /** The last finished run's outcome, until the next Run. */
  readonly last: FarmRunOutcome | null;
  readonly lastCrops: number;
  /** The usual note of a run that did not end well (a compile error, a crash, a limit, the server); null otherwise. */
  readonly note: RunNote | null;
  /** The reply of the last run that did not end well (so the screen can mark lines and show autocorrect); null otherwise. */
  readonly failed: RunResponseV2 | null;
  /** The reply of the run that just came in (ok or not), so the screen can show autocorrect's repairs and question once; null before the first run. */
  readonly response: RunResponseV2 | null;
  /**
   * The request of the run just played (the field BEFORE it, the repaired program), kept after the run is written so that Step by step
   * can ask for a look back at that very run: a debug request with this save. null before a played run and while one is under way.
   */
  readonly sent: ReturnType<typeof farmSubmission> | null;
}

export interface FarmSessionDeps {
  readonly fetch: RunTransport;
  readonly saveStore: Pick<SaveStore, "getSnapshot" | "update">;
  readonly now: () => number;
  readonly offsetMinutes: () => number;
}

export interface FarmSession {
  getState(): FarmState;
  subscribe(listener: () => void): () => void;
  /** Sends the program. Returns false (and does nothing) while a run is under way or no save is loaded. */
  run(program: SavedCode): Promise<boolean>;
  /** The show is over (or skipped): the run is written. Harmless when nothing is waiting or it was written already. */
  finish(): void;
  /** The player leaves the page: a run that is still being shown is written. */
  leave(): void;
}

const REFUSED = { kind: "not-yet", reason: "server-error", line: "The farm could not take this run. Your field is as it was.", file: null, codeLine: null } as RunNote;

const IDLE: FarmState = { phase: "idle", play: null, pending: null, crops: 0, last: null, lastCrops: 0, note: null, failed: null, response: null, sent: null };

/** The number the next run of the day will have (a new day starts again at 1). */
export function nextRunNumber(save: Save, now: number, offsetMinutes: number): number {
  return rollover(save, now, offsetMinutes).save.daily.farmRuns + 1;
}

export function createFarmSession(deps: FarmSessionDeps): FarmSession {
  let state: FarmState = IDLE;
  const listeners = new Set<() => void>();
  let waiting: { readonly response: RunResponseV2; readonly program: SavedCode; readonly startTick: number; readonly sent: ReturnType<typeof farmSubmission> } | null = null;
  const set = (next: FarmState): void => {
    state = next;
    for (const listener of [...listeners]) listener();
  };

  async function reach(submission: ReturnType<typeof farmSubmission>): Promise<RunResponseV2> {
    let status: number;
    let text: string;
    try {
      const transport = deps.fetch;
      const reply = await transport("/api/run", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(submission), signal: new AbortController().signal });
      status = reply.status;
      text = await reply.text();
    } catch {
      return infraError(INFRA_NETWORK, "The game could not reach the server. Check your connection and run again.", { engineHash: "", elapsedMs: 0 });
    }
    const parsed = parseRunReply(status, text, submission);
    if (parsed.ok) return parsed.value;
    if (status === 429) return runApiResponse("runner_busy", submission.objectiveId, RUNNER_BUSY_MESSAGE, 0);
    return infraError(INFRA_REPLY, `The server's answer could not be read (HTTP ${status}): ${parsed.message}.`, { engineHash: "", elapsedMs: 0 });
  }

  const commit = (): void => {
    const job = waiting;
    if (job === null) return;
    waiting = null; // before anything else: a second call (the end of the show, then leaving) finds nothing to write
    let outcome: FarmRunOutcome | null = null;
    deps.saveStore.update(farmRunAction(job.response, job.program, deps.now(), deps.offsetMinutes(), job.startTick, (written) => (outcome = written)));
    // No outcome here: another tab ran the farm on during the show, so this run is refused and says so.
    set({ ...IDLE, last: outcome, lastCrops: state.crops, note: outcome === null ? REFUSED : null, response: state.response, sent: outcome === null ? null : job.sent });
  };

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    async run(typed) {
      const save = deps.saveStore.getSnapshot().save;
      if (state.phase !== "idle" || save === null) return false;
      set({ ...IDLE, phase: "running", last: state.last, lastCrops: state.lastCrops });
      const submission = farmSubmission(save, typed);
      const response = await reach(submission);
      // The text kept is the repaired text when autocorrect repaired it: the player sees that text.
      const { repaired } = response;
      const program: SavedCode = repaired === undefined ? typed : { ...typed, files: typed.files.map((file) => ({ ...file, content: repaired.find((fixed) => fixed.name === file.name)?.content ?? file.content })) };
      const fresh = deps.saveStore.getSnapshot().save ?? save;
      const farm = response.status === "ok" ? response.run?.farm : undefined;
      const play = farm === undefined ? null : farmPlayOf(response, fresh.farm, goldenHarvest(fresh, farm, deps.now(), deps.offsetMinutes()));
      const written = play === null ? null : applyFarmRunResponse(fresh, response, program, deps.now(), deps.offsetMinutes(), save.farm.tick);
      if (play === null || written === null || !written.ok || written.value.outcome === null) {
        // Nothing to show: the program is kept, the field, the clock and the coins stay (applyFarmRunResponse writes only the program).
        deps.saveStore.update(farmRunAction(response, program, deps.now(), deps.offsetMinutes(), save.farm.tick));
        const note = response.status === "ok" ? REFUSED : runNote(response, { files: program.files });
        set({ ...IDLE, last: state.last, lastCrops: state.lastCrops, note, failed: response, response });
        return true;
      }
      // Step by step asks about this very run: the same save (the field before it) and the text that ran.
      const sent = { ...submission, files: program.files };
      waiting = { response, program, startTick: save.farm.tick, sent };
      set({ phase: "playing", play, pending: written.value.outcome, crops: response.run?.farm?.harvests.length ?? 0, last: null, lastCrops: 0, note: null, failed: null, response, sent: null });
      return true;
    },
    finish: commit,
    leave: commit,
  };
}
