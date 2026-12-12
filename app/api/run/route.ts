import { after } from "next/server";
import {
  INFRA_REQUEST,
  INFRA_RUNNER,
  MAX_REQUEST_BYTES,
  type RunResponseV2,
  infraError,
  mintRunId,
  parseRunSubmission,
  requestBytes,
  toRunRequest,
} from "@/lib/runner/contract";
import { RunnerConfigError, selectRunner } from "@/lib/runner/select";

// Contract v2 run API (AGENTS.md §5.5, M1 step 6). The body is a RunSubmissionV2; the server mints the runId,
// the selected runner runs the request, and the answer is one RunResponseV2. Every failure is a typed
// infra_error: a body that is not a contract v2 submission (400), one over 256 KB (413), no runner configured
// for this deployment (503), an unexpected failure (500). The reply goes out before the runner stops its sandbox
// (`after`, M1 step 7). There is no fallback runner (golden rule 3). BotID and
// the full status mapping arrive in M1 step 8.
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

export async function POST(request: Request): Promise<Response> {
  const started = performance.now();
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
  let response: RunResponseV2;
  try {
    response = await selectRunner().run(runRequest, { signal: request.signal, defer: (task) => after(task) });
  } catch (error) {
    if (error instanceof RunnerConfigError) {
      // Bug C1: an unset or forbidden runner is a typed failure, never a runner that runs no player code.
      return failure(503, INFRA_RUNNER, error.message, started);
    }
    return failure(500, INFRA_RUNNER, `The run API failed: ${error instanceof Error ? error.message : String(error)}.`, started);
  }
  return Response.json(response);
}
