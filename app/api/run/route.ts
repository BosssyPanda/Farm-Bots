import { checkBotId } from "botid/server";
import { after } from "next/server";
import catalog from "@/lib/content/catalog.generated.json";
import { objectiveAvailability } from "@/lib/runner/availability";
import {
  INFRA_REQUEST,
  INFRA_RUNNER,
  MAX_REQUEST_BYTES,
  RUNNER_BUSY_MESSAGE,
  RUN_API_HTTP_STATUS,
  type RunResponseV2,
  infraError,
  mintRunId,
  parseRunSubmission,
  requestBytes,
  runApiResponse,
  toRunRequest,
} from "@/lib/runner/contract";
import { RunnerConfigError, selectRunner } from "@/lib/runner/select";
import { plainReason } from "@/lib/runner/sandbox";
import { runSlots } from "@/lib/runner/slots";

// Contract v2 run API (AGENTS.md §5.5; M1 steps 6-8). The body is a RunSubmissionV2; the server mints the runId,
// the selected runner runs the request, and the answer is one RunResponseV2. The order of the checks is the
// route's contract, each failing with a typed reply and no player code run:
//   1. checkBotId (BotID Basic), on Vercel only: a bot gets 403 infra_error `infra-request`;
//   2. the body: not readable or not JSON or not contract v2 (400), over 256 KB (413);
//   3. the objective: an id that is neither registered nor free-plot (400 `infra-request`); on the production
//      deployment a registered objective of an island that is not live (409 objective_locked);
//   4. a run slot: 8 per server instance, no queue (429 runner_busy);
//   5. the runner. HTTP status from the reply's status: the engine's statuses 200, objective_locked 409,
//      runner_busy and quota_exhausted 429, an infra_error the runner returns 503. No runner configured for this
//      deployment: 503. An unexpected exception: 500 with a fixed message; the cause goes to the server log in one
//      line (no player code).
// The reply goes out before the runner stops its sandbox (`after`, M1 step 7). There is no fallback runner (golden
// rule 3). The firewall's rate-limit rule (WAF, applied by the user's go-ahead) answers before this code runs.
export const runtime = "nodejs";
export const maxDuration = 60;

const TOO_LARGE = `The request is over the ${MAX_REQUEST_BYTES}-byte limit.`;

/** An infra_error the route builds itself, before any engine ran: the engine is unknown, so engineHash is "". */
function failure(httpStatus: number, code: string, message: string, started: number): Response {
  return Response.json(infraError(code, message, { engineHash: "", elapsedMs: Math.round(performance.now() - started) }), { status: httpStatus });
}

/** The body's bytes, or null once they pass the cap: the rest is never read into memory. */
async function readCapped(request: Request, cap: number): Promise<Uint8Array | null> {
  if (request.body === null) {
    return new Uint8Array(0);
  }
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    total += value.byteLength;
    if (total > cap) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

/** The HTTP status for a runner's reply (see the order above). */
function httpStatusFor(response: RunResponseV2): number {
  switch (response.status) {
    case "objective_locked":
    case "runner_busy":
    case "quota_exhausted":
      return RUN_API_HTTP_STATUS[response.status];
    case "infra_error":
      return 503;
    default:
      return 200;
  }
}

export async function POST(request: Request): Promise<Response> {
  const started = performance.now();
  const elapsed = (): number => Math.round(performance.now() - started);
  try {
    // 1. BotID, on Vercel only: VERCEL is set by the platform on every Vercel build and function, the same switch
    // lib/runner/select.ts reads. Off Vercel (next dev; next start for the browser tests) nothing is public and
    // BotID cannot classify: under next start checkBotId throws, so the check is skipped there. On Vercel a throw
    // (a missing OIDC token) is an unexpected failure (500), never a pass.
    if (process.env.VERCEL) {
      const verdict = await checkBotId();
      if (verdict.isBot) {
        return failure(403, INFRA_REQUEST, "The request did not pass the bot check.", started);
      }
    }

    // 2. The body.
    if (Number(request.headers.get("content-length") ?? "0") > MAX_REQUEST_BYTES) {
      return failure(413, INFRA_REQUEST, TOO_LARGE, started);
    }
    let bytes: Uint8Array | null;
    try {
      bytes = await readCapped(request, MAX_REQUEST_BYTES);
    } catch {
      return failure(400, INFRA_REQUEST, "The request body could not be read.", started);
    }
    if (bytes === null) {
      return failure(413, INFRA_REQUEST, TOO_LARGE, started);
    }
    let body: unknown;
    try {
      body = JSON.parse(new TextDecoder().decode(bytes));
    } catch {
      // Bug C2: a body that is not JSON is a typed request failure, never a compile error.
      return failure(400, INFRA_REQUEST, "The request body is not valid JSON.", started);
    }
    const submission = parseRunSubmission(body);
    if (!submission.ok) {
      return failure(400, INFRA_REQUEST, `The request does not follow contract v2: ${submission.message}.`, started);
    }
    // The server mints every runId: the hidden-test seed derives from it, so the client never chooses one.
    const runRequest = toRunRequest(submission.value, mintRunId());
    if (requestBytes(runRequest) > MAX_REQUEST_BYTES) {
      return failure(413, INFRA_REQUEST, TOO_LARGE, started);
    }

    // 3. The objective.
    const availability = objectiveAvailability(runRequest.objectiveId, runRequest.mode, catalog);
    if (availability.kind === "unknown") {
      return failure(400, INFRA_REQUEST, availability.message, started);
    }
    if (availability.kind === "locked") {
      return Response.json(runApiResponse("objective_locked", runRequest.objectiveId, availability.message, elapsed()), {
        status: RUN_API_HTTP_STATUS.objective_locked,
      });
    }

    // 4. A run slot, held until the run ends: a reply, a throw or a client that went away.
    const release = runSlots.tryAcquire();
    if (release === null) {
      return Response.json(runApiResponse("runner_busy", runRequest.objectiveId, RUNNER_BUSY_MESSAGE, elapsed()), {
        status: RUN_API_HTTP_STATUS.runner_busy,
      });
    }
    try {
      // 5. The runner.
      const response = await selectRunner().run(runRequest, { signal: request.signal, defer: (task) => after(task) });
      return Response.json(response, { status: httpStatusFor(response) });
    } finally {
      release();
    }
  } catch (error) {
    if (error instanceof RunnerConfigError) {
      // Bug C1: an unset or forbidden runner is a typed failure, never a runner that runs no player code.
      return failure(503, INFRA_RUNNER, error.message, started);
    }
    // One line, no player code: plainReason keeps the error's name and a trimmed, token-redacted message.
    console.error(`farm-bots: the run API failed unexpectedly (${plainReason(error)}).`);
    return failure(500, INFRA_RUNNER, "The run API failed unexpectedly.", started);
  }
}
