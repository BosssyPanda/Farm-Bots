"use client";
/**
 * The challenge the kit opens (founder rulings 2026-12-13): the one `?challenge=` names if it is one of the
 * island's; else, once the save has been read, the first one not yet passed; else the first. The server draws
 * the named one or the first, so a reload with ?challenge= draws the right one with no swap. With none named, a
 * returning player's page may switch once, when the save is read; after that the open challenge is the
 * player's. An unknown ?challenge= falls back the same way, and the address bar is corrected with replaceState.
 */
import { useEffect, useState } from "react";
import type { SaveSnapshot } from "@/lib/ui/runTypes";
import { CHALLENGE_PARAM, challengeIn, firstChallenge, namedChallenge, openingChallenge, type KitChallenge } from "@/lib/ui/kit/challenge";
import { useSaveSnapshot } from "@/lib/ui/saveHooks";
import { saveGate } from "@/lib/ui/saveStatus";

interface Opening {
  readonly id: string;
  /** False until a challenge was named or the save has been read; then the choice stands. */
  readonly settled: boolean;
}

/** The challenges the save has passed: null while it is being read, none when it would not load. */
export function passedChallenges(snapshot: SaveSnapshot | null): ReadonlySet<string> | null {
  const gate = saveGate(snapshot);
  if (gate.kind === "reading") return null;
  if (gate.kind === "blocked") return new Set();
  const passed = Object.entries(gate.save.progress.objectives).filter(([, progress]) => progress?.status === "passed");
  return new Set(passed.map(([id]) => id));
}

/** Points the address bar at the open challenge, with no navigation (Next's router keeps its own state). */
export function replaceChallengeParam(id: string): void {
  const url = new URL(window.location.href);
  url.searchParams.set(CHALLENGE_PARAM, id);
  window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
}

export function useOpenChallenge(challenges: readonly KitChallenge[], param: string | null): KitChallenge {
  const named = namedChallenge(challenges, param);
  const passed = passedChallenges(useSaveSnapshot());
  const [opening, setOpening] = useState<Opening>(() => ({ id: named ?? firstChallenge(challenges).id, settled: named !== null }));
  // Adjusting state during render: React draws the settled choice at once, never the unsettled one in between.
  if (!opening.settled && passed !== null) setOpening({ id: openingChallenge(challenges, null, passed), settled: true });
  const corrected = param !== null && named === null && opening.settled ? opening.id : null;
  useEffect(() => {
    if (corrected !== null) replaceChallengeParam(corrected);
  }, [corrected]);
  return challengeIn(challenges, opening.id);
}
