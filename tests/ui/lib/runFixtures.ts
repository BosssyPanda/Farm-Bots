/**
 * Run helpers for the loop tests: [qa]'s canned FIXTURE replies, committed exactly as the
 * FixtureRunController commits them, and a fake RunController the test lands replies on by hand.
 */
import { buildFixtureReply, type FixtureOutcome } from "@/lib/ui/run/fixtureReplies";
import type { RunController, RunControllerState, RunDone, RunEnd, RunSubmissionV2, SubmitResult } from "@/lib/ui/runTypes";

/** `outcome`'s canned reply to `submission`: saveCommitted on status ok for the same objective (C15). */
export async function fixtureDone(outcome: FixtureOutcome, submission: RunSubmissionV2): Promise<RunDone> {
  const response = await buildFixtureReply(outcome, submission, `fixture-${outcome}`);
  const saveCommitted = response.status === "ok" && response.objectiveId === submission.objectiveId;
  return { phase: "done", submission, response, saveCommitted };
}

interface Flight {
  readonly submission: RunSubmissionV2;
  readonly settle: (end: RunEnd) => void;
}

/** The contract's single-flight RunController, with replies landed by reply(). */
export class FakeRunController implements RunController {
  readonly submissions: RunSubmissionV2[] = [];
  aborts = 0;
  private state: RunControllerState = { phase: "idle" };
  private flight: Flight | null = null;

  getState(): RunControllerState {
    return this.state;
  }

  subscribe(): () => void {
    return () => undefined;
  }

  submit(submission: RunSubmissionV2): SubmitResult {
    if (this.flight !== null) return { accepted: false, reason: "already-running" };
    this.submissions.push(submission);
    let settle: (end: RunEnd) => void = () => undefined;
    const ended = new Promise<RunEnd>((resolve) => {
      settle = resolve;
    });
    this.flight = { submission, settle };
    this.state = { phase: "running", submission, startedAt: 0, elapsedMs: () => 0 };
    return { accepted: true, ended };
  }

  abort(): void {
    this.aborts += 1;
    const flight = this.flight;
    if (flight === null) return;
    this.flight = null;
    this.state = { phase: "idle" };
    flight.settle({ kind: "aborted" });
  }

  /** Lands `outcome`'s reply on the run in flight; "dropped" when abort() came while it was built. */
  async reply(outcome: FixtureOutcome): Promise<"landed" | "dropped"> {
    const flight = this.flight;
    if (flight === null) throw new Error("no run in flight");
    const done = await fixtureDone(outcome, flight.submission);
    if (this.flight !== flight) return "dropped";
    this.flight = null;
    this.state = done;
    flight.settle({ kind: "done", state: done });
    return "landed";
  }
}
