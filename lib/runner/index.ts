import type { ObjectiveCatalog, RunRequest, RunResponse } from "../types";

/**
 * The v1 runner interface ({code, farmState} in, the v1 RunResponse out). Since M1 step 6 nothing selects a v1
 * runner: the run API speaks contract v2 (lib/runner/contract.ts) and picks its runner in lib/runner/select.ts.
 * Only the v1 files still waiting on their replacement implement this: demo.ts (deletion awaiting the user's
 * go-ahead) and sandbox.ts (replaced in M1 step 7).
 */
export interface JavaRunner {
  run(req: RunRequest): Promise<RunResponse>;
  catalog(): Promise<ObjectiveCatalog>;
}
