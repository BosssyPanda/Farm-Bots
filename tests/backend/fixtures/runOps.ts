// The run part's counted operations for fixtures that build engine envelopes by hand (U1): a run with no shelf
// or ledger counts nothing. One place, so the shape of run.ops changes here only.
import type { VerdictOps } from "@/lib/runner/contract";

export const NO_OPS: VerdictOps = { compares: 0, swaps: 0, probes: 0 };
