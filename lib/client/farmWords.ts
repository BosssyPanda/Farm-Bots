/*
 * The words of the player's own farm page. The ones the owner quoted are marked QUOTED (23 Dec 2026); every other line is a
 * PROPOSAL in the same tone, for the owner to read. Pure.
 */
import { FARM_PAY_FULL_RUNS, FARM_PAY_REDUCED_UNTIL_RUN, FIRST_HARVEST_BONUS, GOLDEN_COINS } from "@/content/economy/params";
import type { FarmRunOutcome } from "@/lib/game/coins";

export const FARM_WORDS = {
  /** QUOTED: the sign on the map and the page's name. */
  name: "My farm",
  /** PROPOSAL: the page's tab title. */
  pageTitle: "My farm · Aetherscript",
  /** PROPOSAL: the island sign's kicker above "Home Farm" is the kit's own; this is the plank text. */
  run: "Run",
  /** QUOTED: the 2 speed buttons. */
  faster: "Faster",
  fastest: "Skip to the end",
  /** PROPOSAL: the Faster button once it is on (a press goes back to normal speed). */
  normalSpeed: "Normal speed",
  /** PROPOSAL: shown instead of the page when the farm is closed. */
  closedLine: "Your own farm opens when you pass First Sprout, the first challenge on Home Farm.",
  closedLink: "Back to the map",
  /** PROPOSAL: the plank while the engine works and while the farm plays. */
  working: "Bossy is working",
  /** PROPOSAL: a run that the farm could not take (a reply that is not this field). */
  rejected: "The farm could not take this run. Your field is as it was.",
} as const;

/** QUOTED: "My farm · Run 2 of 4 today: full pay". The later two lines are PROPOSALS in the same tone. */
export function paperLine(runNumber: number): string {
  if (runNumber <= FARM_PAY_FULL_RUNS) return `${FARM_WORDS.name} · Run ${runNumber} of ${FARM_PAY_FULL_RUNS} today: full pay`;
  if (runNumber <= FARM_PAY_REDUCED_UNTIL_RUN) return `${FARM_WORDS.name} · Run ${runNumber} of ${FARM_PAY_REDUCED_UNTIL_RUN} today: a quarter of the pay`;
  return `${FARM_WORDS.name} · Run ${runNumber} today: no coins, the crops still grow`;
}

const cropWord = (id: string): string => id.charAt(0) + id.slice(1).toLowerCase();

/**
 * QUOTED: "12 crops harvested. +31 coins." and "First wheat: 25 extra coins." The line for a quarter or a no-pay run and for a run
 * that harvested nothing are PROPOSALS.
 */
export function payLines(outcome: FarmRunOutcome, crops: number): readonly string[] {
  const lines: string[] = [];
  const quarter = outcome.percent < 100 ? " This run paid a quarter." : "";
  if (crops === 0 && outcome.coinsPaid > 0) {
    // The Price Board and the Crate Stacker pay without a harvest.
    lines.push(`Your machines earned ${outcome.coinsPaid} ${outcome.coinsPaid === 1 ? "coin" : "coins"}.${quarter}`);
  } else if (crops === 0) {
    lines.push("Nothing was ready to harvest. +0 coins.");
  } else if (outcome.percent === 0) {
    lines.push(`${crops} ${crops === 1 ? "crop" : "crops"} harvested. No coins for this run, the crops still grew.`);
  } else {
    const total = outcome.coinsPaid;
    lines.push(`${crops} ${crops === 1 ? "crop" : "crops"} harvested. +${total} ${total === 1 ? "coin" : "coins"}.${quarter}`);
  }
  if (outcome.golden) lines.push(`1 golden crop: ${GOLDEN_COINS} extra coins.`);
  for (const crop of outcome.newCrops) lines.push(`First ${cropWord(crop).toLowerCase()}: ${FIRST_HARVEST_BONUS} extra coins.`);
  return lines;
}
