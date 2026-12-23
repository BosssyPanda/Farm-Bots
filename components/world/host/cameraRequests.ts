/**
 * The kit's Tour and Reset view (and the R key) on the block island: each new request id moves the rig once, as
 * the sample wires ui:tour and ui:reset (look-samples commit 6362a5d, main.js: rig.tour(), rig.reset()).
 * - The first request seen is the baseline: one made before the island was up is never replayed.
 * - Reduced motion: Reset cuts to the hero pose at once; Tour runs the rig's own reduced tour, each leg a cut
 *   (shared/camera.mjs tour()).
 * - "field" (a lesson step or challenge opened, usePublishFieldView) takes the field close-up, a cut under reduced
 *   motion (the rig's own focusField).
 * - The sample has no rule against a run's or the win's camera move, so the latest move wins: tour() and reset()
 *   cancel a scripted move, and a later run:start or run:win cancels a tour.
 */
import type { CameraRequest } from "@/lib/stores/cockpit";

export interface CameraRequestRig {
  tour(): void;
  reset(): void;
  focusField(): void;
  pose(name: "hero" | "place", opts: { instant: boolean }): boolean;
}

export interface CameraRequests {
  take(request: CameraRequest | null, reduced: boolean): void;
}

/** Home to the hero pose: the rig's 1.2 s move, or a cut under reduced motion. */
export function returnToHero(rig: CameraRequestRig, reduced: boolean): void {
  if (reduced) rig.pose("hero", { instant: true });
  else rig.reset();
}

/** Home while a lesson step or challenge is open: the field close-up (a cut under reduced motion, as the rig's focusField is). */
export function returnToField(rig: Pick<CameraRequestRig, "focusField">): void {
  rig.focusField();
}

export function createCameraRequests(rig: CameraRequestRig): CameraRequests {
  let seen = false;
  let lastId: number | null = null;
  return {
    take(request, reduced) {
      const id = request?.id ?? null;
      if (!seen) {
        seen = true;
        lastId = id;
        return;
      }
      if (request === null || id === lastId) return;
      lastId = id;
      if (request.kind === "tour") rig.tour();
      else if (request.kind === "field") returnToField(rig);
      else if (request.kind === "place") rig.pose("place", { instant: reduced });
      else returnToHero(rig, reduced);
    },
  };
}
