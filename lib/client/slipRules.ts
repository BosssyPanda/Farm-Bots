/**
 * The rules for the natural slips of a beginner (./slips), loaded apart from the page: they are needed only once a run was not
 * right, and they weigh as much as a small library. The island screen loads them as soon as it stands; until then, and if the
 * chunk never comes, runNote.ts says its older, more general words.
 */
import type { legalSlip } from "./slips/legal";
import type { refusedSlip } from "./slips/refused";

export interface SlipRules {
  readonly refusedSlip: typeof refusedSlip;
  readonly legalSlip: typeof legalSlip;
}

let rules: SlipRules | null = null;

export const slipRules = (): SlipRules | null => rules;

export async function loadSlipRules(): Promise<void> {
  if (rules !== null) return;
  const [refused, legal] = await Promise.all([import("./slips/refused"), import("./slips/legal")]);
  rules = { refusedSlip: refused.refusedSlip, legalSlip: legal.legalSlip };
}
