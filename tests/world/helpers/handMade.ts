import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { parseReplayRun } from "@/lib/sim/parse";
import type { ReplayRun } from "@/lib/sim/types";

const FIXTURE_ROOT = path.resolve(__dirname, "..", "..", "..", "fixtures", "engine");

/** What every hand-made start, shelf and ledger fixture says it is (brief-world-w4 steps 1 and 7). */
export const HAND_MADE_REMOVED_BY = "backend M1 step 6 real envelopes";

interface Sidecar {
  readonly label: string;
  readonly removedBy: string;
  readonly provenance: string;
  readonly sha256: string;
}

function isSidecar(value: unknown): value is Sidecar {
  if (typeof value !== "object" || value === null) return false;
  return (
    "label" in value &&
    typeof value.label === "string" &&
    "removedBy" in value &&
    typeof value.removedBy === "string" &&
    "provenance" in value &&
    typeof value.provenance === "string" &&
    "sha256" in value &&
    typeof value.sha256 === "string"
  );
}

/** A hand-made fixture's sidecar, after checking it names the data file's sha256. */
export function handMadeSidecar(relative: string): Sidecar {
  const file = path.join(FIXTURE_ROOT, relative);
  const sidecar: unknown = JSON.parse(readFileSync(`${file}.meta.json`, "utf8"));
  if (!isSidecar(sidecar)) throw new Error(`${relative}.meta.json needs label, removedBy, provenance and sha256`);
  const sha256 = createHash("sha256").update(readFileSync(file)).digest("hex");
  if (sidecar.sha256 !== sha256) throw new Error(`${relative}.meta.json names sha256 ${sidecar.sha256}, the file is ${sha256}`);
  return sidecar;
}

/** A hand-made run with its start frame, narrowed by the same parser real replies go through. */
export function readHandMadeRun(relative: string): ReplayRun {
  handMadeSidecar(relative);
  const parsed: unknown = JSON.parse(readFileSync(path.join(FIXTURE_ROOT, relative), "utf8"));
  return parseReplayRun(parsed);
}
