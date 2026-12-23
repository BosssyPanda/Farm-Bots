/**
 * Run and save helpers for the [ui] tests, on [qa]'s FIXTURE kit (lib/ui/run/kit.ts: backend's real run
 * controller, save store and reducer): a kit whose replies wait until release(), one run to its RunDone,
 * saves built from a fresh one, and a fake save store for the snapshots the memory store never produces
 * (an old-save notice, a save that would not load, a conflict, a refused write).
 */
import { vi, type Mock } from "vitest";
import { createFixtureKit, type FixtureKit, type FixtureRunOutcome, type TimerHandle } from "@/lib/ui/run/kit";
import type { ReplaceResult, RunDone, RunSubmissionV2, SaveSnapshot, SaveStore, Save, UpdateResult } from "@/lib/ui/runTypes";

type ObjectiveProgress = Save["progress"]["objectives"][string];
type ConceptProgress = Save["progress"]["concepts"][string];

export interface ManualKit {
  readonly kit: FixtureKit;
  /** Lands every reply whose timer is waiting. */
  readonly release: () => void;
  /** Replies waiting on their timer. */
  readonly waiting: () => number;
}

/** A fresh kit whose FIXTURE replies wait until release(); `clock` is its run timer's (default performance.now). */
export function manualKit(clock?: () => number): ManualKit {
  const timers = new Map<number, () => void>();
  let last = 0;
  const kit = createFixtureKit({
    clock,
    setTimer: (callback) => {
      last += 1;
      timers.set(last, callback);
      return last as unknown as TimerHandle;
    },
    clearTimer: (handle) => {
      timers.delete(handle as unknown as number);
    },
  });
  const release = (): void => {
    const due = [...timers.values()];
    timers.clear();
    due.forEach((callback) => callback());
  };
  return { kit, release, waiting: () => timers.size };
}

/** One run of `submission` on `kit` with `outcome`'s reply, to its RunDone; throws when refused or aborted. */
export async function kitDone(kit: FixtureKit, outcome: FixtureRunOutcome, submission: RunSubmissionV2): Promise<RunDone> {
  kit.setOutcome(outcome);
  const submitted = kit.controller.submit(submission);
  if (!submitted.accepted) throw new Error(`the run was refused: ${submitted.reason}`);
  const end = await submitted.ended;
  if (end.kind !== "done") throw new Error("the run was aborted");
  return end.state;
}

/** The save a new player starts with: the memory store's fresh save. */
export function freshSave(): Save {
  const save = createFixtureKit({ delayMs: 0 }).saveStore.getSnapshot().save;
  if (save === null) throw new Error("a fresh kit has no save");
  return save;
}

export function snapshotOf(save: Save | null, flags: Partial<Omit<SaveSnapshot, "save">> = {}): SaveSnapshot {
  return { save, oldSaveNotice: false, corrupt: null, conflict: false, writeFailed: false, ...flags };
}

const ATTEMPTED: ObjectiveProgress = {
  status: "open",
  passes: [],
  failedRuns: 1,
  notRightRuns: 1,
  lastRunHash: "fixture-run-hash",
  solutionUnlocked: false,
  assistNext: false,
};
const UNTOUCHED: ConceptProgress = { credits: 0, failStreak: 0, recapDue: false, mastered: false };

/** `save` with the objective's progress patched (an attempted objective by default). */
export function withObjective(save: Save, objectiveId: string, patch: Partial<ObjectiveProgress>): Save {
  const objective: ObjectiveProgress = { ...ATTEMPTED, ...save.progress.objectives[objectiveId], ...patch };
  return { ...save, progress: { ...save.progress, objectives: { ...save.progress.objectives, [objectiveId]: objective } } };
}

/** `save` with the concept's progress patched. */
export function withConcept(save: Save, code: string, patch: Partial<ConceptProgress>): Save {
  const concept: ConceptProgress = { ...UNTOUCHED, ...save.progress.concepts[code], ...patch };
  return { ...save, progress: { ...save.progress, concepts: { ...save.progress.concepts, [code]: concept } } };
}

export interface FakeSaveStore extends SaveStore {
  /** Replaces the snapshot and tells the subscribers, as the real store does on a change. */
  readonly set: (next: SaveSnapshot) => void;
  readonly update: Mock<SaveStore["update"]>;
  readonly refresh: Mock<SaveStore["refresh"]>;
  readonly dismissOldSaveNotice: Mock<SaveStore["dismissOldSaveNotice"]>;
  readonly replaceWithFresh: Mock<SaveStore["replaceWithFresh"]>;
  readonly importSave: Mock<SaveStore["importSave"]>;
}

/** A save store over `initial` that records what the screens ask of it; updates are refused (no-save). */
export function fakeSaveStore(initial: SaveSnapshot): FakeSaveStore {
  let snapshot = initial;
  const listeners = new Set<() => void>();
  const set = (next: SaveSnapshot): void => {
    snapshot = next;
    [...listeners].forEach((listener) => listener());
  };
  return {
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    set,
    update: vi.fn<SaveStore["update"]>((): UpdateResult => ({ ok: false, reason: "no-save" })),
    refresh: vi.fn<SaveStore["refresh"]>(() => false),
    dismissOldSaveNotice: vi.fn<SaveStore["dismissOldSaveNotice"]>(() => set({ ...snapshot, oldSaveNotice: false })),
    replaceWithFresh: vi.fn<SaveStore["replaceWithFresh"]>((): ReplaceResult => ({ ok: true })),
    importSave: vi.fn<SaveStore["importSave"]>((): ReplaceResult => ({ ok: true })),
  };
}

/** A fresh kit whose save store is `store` (its controller still commits to its own memory store). */
export function kitWithStore(store: SaveStore): FixtureKit {
  return { ...createFixtureKit({ delayMs: 0 }), saveStore: store };
}
