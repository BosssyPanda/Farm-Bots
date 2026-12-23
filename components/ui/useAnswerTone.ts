"use client";
/**
 * The soft tone that answers a right and a wrong check (design.md change 8): it plays once when the verdict lands on the screen,
 * in the render that shows "Right" or "Not yet", never for a result already standing when the screen or the step opens.
 * `tick` names the verdict on show (a count or a run state; a change means a new verdict), `scope` names the paper (a step or a
 * challenge: a change of scope is a new paper, not a new answer). The tone is the synth's, on the sfx bus: the mute and the
 * Effects slider silence it, and nothing sounds before the player's first press or key. Bossy's voice (lib/audio/bossyVoice.ts) answers with it.
 */
import { useEffect, useRef } from "react";
import { currentRow, toneFor } from "@/lib/stores/rightRow";
import { playBossyVoice } from "@/lib/audio/bossyVoice";
import { acquireWorldAudio, type AnswerTone, type WorldAudio } from "@/lib/audio/worldAudio";

export function useAnswerTone(outcome: AnswerTone | null, tick: unknown, scope: unknown = null): void {
  const audio = useRef<WorldAudio | null>(null);
  const seen = useRef({ tick, scope });
  useEffect(() => {
    const handle = acquireWorldAudio();
    audio.current = handle;
    return () => {
      audio.current = null;
      handle.release();
    };
  }, []);
  useEffect(() => {
    const was = seen.current;
    seen.current = { tick, scope };
    if (outcome === null || was.scope !== scope || Object.is(was.tick, tick)) return;
    // A right answer sounds a step higher for each in the row (lib/stores/rightRow.ts); the row was set when the answer was counted.
    audio.current?.play(outcome === "right" ? toneFor(currentRow()) : outcome);
    // Bossy answers too, in his own voice (the Voice slider and Mute reach it; 1 sound at a time, 1 every 1.2 s).
    playBossyVoice(outcome === "right" ? "right" : "notYet");
  }, [outcome, tick, scope]);
}
