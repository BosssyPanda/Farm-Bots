/**
 * FIXTURE: the four not-passed sample notes that /dev/kit shows without a run (brief-kit-notpassed.md): backend's
 * runNote words (lib/client/runNote.ts) with each sample's numbers, read from fixtures/ui/run-note-lines.json
 * (DRAFT, like backend's lines). Every real run's note comes from backend's runNote itself, on both kits
 * (components/screens/kitIsland/useKitRun.ts); tests/ui/kitState/fixtureRunNote.test.ts checks that each sample
 * is what runNote says for the same reply, so the dev pictures and the game agree.
 */
import notes from "@/fixtures/ui/run-note-lines.json";
import type { NotYetNote } from "./runNote";

export type FixtureSampleReason = keyof typeof notes.samples;

export const FIXTURE_NOTE_SAMPLES: Readonly<Record<FixtureSampleReason, NotYetNote>> = {
  "checks-failed": { ...notes.samples["checks-failed"], kind: "not-yet", reason: "checks-failed" },
  "compile-error": { ...notes.samples["compile-error"], kind: "not-yet", reason: "compile-error" },
  "time-limit": { ...notes.samples["time-limit"], kind: "not-yet", reason: "time-limit" },
  "too-many-runs": { ...notes.samples["too-many-runs"], kind: "not-yet", reason: "too-many-runs" },
};
