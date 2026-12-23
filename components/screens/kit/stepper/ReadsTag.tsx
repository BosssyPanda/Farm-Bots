"use client";
/**
 * "reads 8": what Bossy read on the lit line, a speech tag over the field (the picture's tag above his head).
 * It shows only while Step by step is open and the step read something. The 3D island has no screen position of Bossy
 * that the page can read (the world is drawn in a worker), so the tag stands at the field's visible middle, above the
 * crops, not on his head: see the report.
 */
import type { ReactElement } from "react";
import { readsAt } from "@/lib/debug/trace";
import { useStepStore } from "@/lib/stores/stepByStep";
import { STEP_COPY } from "./copy";
import s from "./readsTag.module.css";

export function ReadsTag(): ReactElement | null {
  const open = useStepStore((state) => state.phase === "open");
  const step = useStepStore((state) => (state.trace === null ? null : (state.trace.steps[state.index] ?? null)));
  const value = open && step !== null ? readsAt(step) : null;
  if (value === null) return null;
  return (
    <div className={s.reads} data-step-reads aria-hidden="true">
      {STEP_COPY.reads(value)}
    </div>
  );
}
