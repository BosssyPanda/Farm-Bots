"use client";
/**
 * "reads 8": what Bossy read on the lit line, a speech tag over the field (the picture's tag above his head).
 * It shows only while Step by step is open and the step read something. Its tail points at Bossy's head, where the island's
 * runtime projects it (lib/stores/bossyScreen.ts); without a position (the 2D board) it stands at the field's middle, no tail.
 */
import { useEffect, type CSSProperties, type ReactElement } from "react";
import { useBossyScreen, wantBossyScreen } from "@/lib/stores/bossyScreen";
import { readsAt } from "@/lib/debug/trace";
import { useStepStore } from "@/lib/stores/stepByStep";
import { STEP_COPY } from "./copy";
import s from "./readsTag.module.css";

export function ReadsTag(): ReactElement | null {
  const open = useStepStore((state) => state.phase === "open");
  const step = useStepStore((state) => (state.trace === null ? null : (state.trace.steps[state.index] ?? null)));
  const value = open && step !== null ? readsAt(step) : null;
  const shown = value !== null;
  const point = useBossyScreen((state) => state.point);
  // The runtime projects Bossy's head for this tag only while it is up.
  useEffect(() => {
    wantBossyScreen(shown);
    return () => wantBossyScreen(false);
  }, [shown]);
  if (value === null) return null;
  const style = point === null ? undefined : ({ left: point.x, top: point.y - 14, translate: "-50% -100%" } as CSSProperties);
  return (
    <div className={s.reads} style={style} data-pointing={point === null ? undefined : "true"} data-step-reads aria-hidden="true">
      {STEP_COPY.reads(value)}
    </div>
  );
}
