/*
 * MockRunner (M1 step 6): a test double for the run API's own tests. It runs no player code, so it exists only
 * under NODE_ENV=test: constructing it anywhere else throws, and runner selection refuses FARM_BOTS_RUNNER=mock
 * on Vercel and outside tests (bug C14). Its default answer is labelled as a mock: an ok free-plot run with no
 * actions, engineHash "0000000000000000" (no real engine build has it) and no verdict.
 */
import { CONTRACT_VERSION, type Frame, type RunOptions, type RunRequestV2, type RunResponseV2, type Runner, utf8Length } from "./contract";

/** The engineHash of every mock answer: no real engine build has it. */
export const MOCK_ENGINE_HASH = "0000000000000000";

/** A mock answer for the request: what the test wants the "engine" to have said. */
export type MockAnswer = (request: RunRequestV2, options: RunOptions) => RunResponseV2 | Promise<RunResponseV2>;

/** The default mock answer: ok on the empty free plot, no actions, no output, no verdict. */
export function mockOkResponse(request: RunRequestV2): RunResponseV2 {
  const frames: Frame[] = [{ t: 0, a: "end", x: 0, y: 0, d: {}, w: {}, shelf: null }];
  return {
    v: CONTRACT_VERSION,
    runId: request.runId,
    objectiveId: request.objectiveId,
    status: "ok",
    diagnostics: [],
    run: {
      start: { width: 12, height: 8, x: 0, y: 0, d: {}, shelf: null, ledger: null },
      frames,
      frameCount: 1,
      framesTruncated: false,
      ticks: 0,
      ops: { compares: 0, swaps: 0, probes: 0 },
      tickLimit: 5_000,
      stdout: "",
      stdoutTruncated: false,
      runtimeError: null,
      watchNamesDropped: 0,
      call: null,
    },
    verdict: null,
    meta: { engineHash: MOCK_ENGINE_HASH, elapsedMs: 0, frameBytes: utf8Length(JSON.stringify(frames)) },
  };
}

/** Answers every request with the test's answer (default {@link mockOkResponse}) and records the requests it got. */
export class MockRunner implements Runner {
  readonly kind = "mock" as const;
  /** Every request this runner answered, in order. */
  readonly requests: RunRequestV2[] = [];
  private readonly answer: MockAnswer;

  constructor(answer: MockAnswer = mockOkResponse) {
    if (process.env.NODE_ENV !== "test") {
      throw new Error("MockRunner is for tests only (NODE_ENV=test): it runs no player code.");
    }
    this.answer = answer;
  }

  async run(request: RunRequestV2, options: RunOptions = {}): Promise<RunResponseV2> {
    this.requests.push(request);
    return this.answer(request, options);
  }
}
