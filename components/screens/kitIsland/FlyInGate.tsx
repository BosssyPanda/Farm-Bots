"use client";
/**
 * The island page's door to "Bossy flies in" (order fly-in). It only asks the save whether something new is waiting; everything
 * else (the words, the sign, the keys, the 3D) loads when there is something to show, so the page's first load stays as it was.
 */
import { lazy, Suspense, useEffect, useMemo, useState, type ReactElement } from "react";
import { pendingFlyIns } from "@/lib/game/flyInPending";
import { useFlyIn } from "@/lib/stores/flyIn";
import { useSaveProgress } from "@/lib/ui/saveHooks";

const FlyInPresenter = lazy(() => import("./FlyInPresenter"));

/** What goes first: the page's first picture and the loading picture, a greeting or card on the clipboard, an open results paper. */
const FIRST = '#island-boot,[data-island-loading],[data-kit-part="card"][data-sheet],[data-kit-part="results"]:not([inert])';
/** A lesson or practice step. Only a new title can fall due in the middle of one; it waits for the challenge after it. */
const STEP = '[data-lesson-step],[data-sql-task*="/"]';
type Wait = "all" | "titles" | "none";

export function FlyInGate(): ReactElement | null {
  const progress = useSaveProgress();
  const busy = useFlyIn((state) => state.resultsBusy);
  const up = useFlyIn((state) => state.sign !== null);
  const [wait, setWait] = useState<Wait>("all");
  useEffect(() => {
    const look = (): void => setWait(document.querySelector(FIRST) !== null ? "all" : document.querySelector(STEP) !== null ? "titles" : "none");
    look();
    const timer = window.setInterval(look, 400);
    return () => window.clearInterval(timer);
  }, []);
  const save = progress?.save ?? null;
  const pending = useMemo(() => (save === null ? [] : pendingFlyIns(save)), [save]);
  if (pending.length === 0 && !up) return null;
  const held = busy || wait === "all" || (wait === "titles" && pending.every((item) => item.kind === "title"));
  if (held && !up) return null;
  return (
    <Suspense fallback={null}>
      <FlyInPresenter pending={pending} />
    </Suspense>
  );
}
