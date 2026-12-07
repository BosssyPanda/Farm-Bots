/**
 * Server-side reader for the contract handoff 1 envelopes in fixtures/engine/handoff1. FIXTURE data:
 * real engine envelopes (engineHash 6b123dcf32b97d19); each file's `.meta.json` sidecar records its
 * provenance and that chore/m2-reconcile removes them once real runs replace them.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { parseReplayEnvelope, type ReplayEnvelope } from "@/lib/sim/parse";
import type { RunPart } from "@/lib/sim/types";

export const HANDOFF_ENVELOPE_NAMES = [
  "1-ok-mix",
  "2-watch-heavy",
  "3-runtime-error",
  "4-time-limit",
  "5-frames-truncated",
  "6-gate-error",
] as const;
export type HandoffEnvelopeName = (typeof HANDOFF_ENVELOPE_NAMES)[number];

/** Envelopes 1-5, the ones with frames: the choices on /dev/playback. */
export const DEV_ENVELOPE_NAMES = [
  "1-ok-mix",
  "2-watch-heavy",
  "3-runtime-error",
  "4-time-limit",
  "5-frames-truncated",
] as const satisfies ReadonlyArray<HandoffEnvelopeName>;
export type DevEnvelopeName = (typeof DEV_ENVELOPE_NAMES)[number];

const FIXTURE_DIR = path.join("fixtures", "engine", "handoff1");

/** An envelope's raw JSON, unvalidated. Paths resolve from the project root (Next.js and Vitest both run there). */
export function readHandoffJson(name: HandoffEnvelopeName): unknown {
  const file = path.join(process.cwd(), FIXTURE_DIR, `${name}.json`);
  const parsed: unknown = JSON.parse(readFileSync(file, "utf8"));
  return parsed;
}

/** An envelope narrowed to contract v2; throws ReplayParseError when the file breaks the contract. */
export function readHandoffEnvelope(name: HandoffEnvelopeName): ReplayEnvelope {
  return parseReplayEnvelope(readHandoffJson(name));
}

/** One envelope as the dev page receives it. */
export interface DevEnvelope {
  readonly name: DevEnvelopeName;
  readonly status: string;
  readonly engineHash: string;
  readonly run: RunPart;
}

/** Envelopes 1-5, parsed. Throws when one of them has no run, since the dev page exists to replay frames. */
export function loadDevEnvelopes(): ReadonlyArray<DevEnvelope> {
  return DEV_ENVELOPE_NAMES.map((name): DevEnvelope => {
    const envelope = readHandoffEnvelope(name);
    if (envelope.run === null) throw new Error(`fixture ${name} has no run, so it has no frames to replay`);
    return { name, status: envelope.status, engineHash: envelope.engineHash, run: envelope.run };
  });
}
