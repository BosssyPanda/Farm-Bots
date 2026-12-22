/**
 * The "Bossy explains" cards of ONE island for the island page (server components only, like lib/ui/islandLessons.ts): it reads the
 * island's data file (lib/ui/cards/<island>.json) and no other. The template import below is bundled by webpack as one on-demand
 * chunk per file, so a request for Market Town loads market-town.json only. The page hands the cards to the kit, so a card is there
 * at once when a topic's first step opens. An island with no file has no cards. Any other failure to read the file throws.
 */
import type { IslandId } from "@/fixtures/engine/first-pass/types";
import { cardsFromRaw, type ExplainCard, type RawCard } from "./explainCards";

/** webpack's "no such file" is code MODULE_NOT_FOUND; Vitest's (Vite) is "Unknown variable dynamic import". Nothing else counts as missing. */
function isMissingModule(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const { code, message } = error as { code?: unknown; message?: unknown };
  return code === "MODULE_NOT_FOUND" || (typeof message === "string" && message.startsWith("Unknown variable dynamic import"));
}

/** The island's cards by concept code; empty for an island that has no data file. */
export async function islandCards(islandId: IslandId): Promise<Readonly<Record<string, ExplainCard>>> {
  let raw: readonly RawCard[];
  try {
    raw = ((await import(`./cards/${islandId}.json`)) as { default: readonly RawCard[] }).default;
  } catch (error) {
    if (isMissingModule(error)) return {};
    throw error;
  }
  return Object.fromEntries(cardsFromRaw(raw).map((card) => [card.topic, card]));
}
