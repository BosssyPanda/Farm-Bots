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

export function FlyInGate(): ReactElement | null {
  const progress = useSaveProgress();
  const busy = useFlyIn((state) => state.resultsBusy);
  const up = useFlyIn((state) => state.sign !== null);
  // A greeting or a card standing on the clipboard goes first: the moment waits until it is closed.
  const [sheetUp, setSheetUp] = useState(true);
  useEffect(() => {
    const look = (): void => setSheetUp(document.querySelector('[data-kit-part="card"][data-sheet]') !== null);
    look();
    const timer = window.setInterval(look, 400);
    return () => window.clearInterval(timer);
  }, []);
  const save = progress?.save ?? null;
  const pending = useMemo(() => (save === null ? [] : pendingFlyIns(save)), [save]);
  if (pending.length === 0 && !up) return null;
  if ((busy || sheetUp) && !up) return null;
  return (
    <Suspense fallback={null}>
      <FlyInPresenter pending={pending} />
    </Suspense>
  );
}
