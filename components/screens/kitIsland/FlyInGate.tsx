"use client";
/**
 * The island page's door to "Bossy flies in" (order fly-in). It only asks the save whether something new is waiting; everything
 * else (the words, the sign, the keys, the 3D) loads when there is something to show, so the page's first load stays as it was.
 */
import { lazy, Suspense, useMemo, type ReactElement } from "react";
import { pendingFlyIns } from "@/lib/game/flyInPending";
import { useFlyIn } from "@/lib/stores/flyIn";
import { useSaveProgress } from "@/lib/ui/saveHooks";

const FlyInPresenter = lazy(() => import("./FlyInPresenter"));

export function FlyInGate(): ReactElement | null {
  const progress = useSaveProgress();
  const busy = useFlyIn((state) => state.resultsBusy);
  const up = useFlyIn((state) => state.sign !== null);
  const save = progress?.save ?? null;
  const pending = useMemo(() => (save === null ? [] : pendingFlyIns(save)), [save]);
  if (pending.length === 0 && !up) return null;
  if (busy && !up) return null;
  return (
    <Suspense fallback={null}>
      <FlyInPresenter pending={pending} />
    </Suspense>
  );
}
