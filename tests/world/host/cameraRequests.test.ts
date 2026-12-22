import { describe, expect, it } from "vitest";
import { createCameraRequests, returnToHero } from "@/components/world/host/cameraRequests";
import type { CameraRequest } from "@/lib/stores/cockpit";

function fakeRig() {
  const calls: string[] = [];
  const rig = {
    tour: () => {
      calls.push("tour");
    },
    reset: () => {
      calls.push("reset");
    },
    focusField: () => {
      calls.push("field");
    },
    pose: (name: "hero", opts: { instant: boolean }) => {
      calls.push(`pose:${name}:${opts.instant ? "instant" : "moved"}`);
      return true;
    },
  };
  return { rig, calls };
}

const tour = (id: number): CameraRequest => ({ kind: "tour", id });
const reset = (id: number): CameraRequest => ({ kind: "reset", id });
const field = (id: number): CameraRequest => ({ kind: "field", id });

describe("the kit's Tour and Reset view on the block island (look-samples commit 6362a5d, main.js ui:tour, ui:reset)", () => {
  it("ignores the request standing when the island comes up, and never replays it", () => {
    const { rig, calls } = fakeRig();
    const requests = createCameraRequests(rig);
    requests.take(tour(3), false);
    requests.take(tour(3), false);
    expect(calls).toEqual([]);
  });

  it("calls tour once for a new tour id, and reset once for a new reset id", () => {
    const { rig, calls } = fakeRig();
    const requests = createCameraRequests(rig);
    requests.take(null, false);
    requests.take(tour(1), false);
    expect(calls).toEqual(["tour"]);
    requests.take(reset(2), false);
    expect(calls).toEqual(["tour", "reset"]);
  });

  it("takes the field close-up for each new field request, so after Reset view the next step returns to it (design.md change 1)", () => {
    const { rig, calls } = fakeRig();
    const requests = createCameraRequests(rig);
    requests.take(null, false);
    requests.take(field(1), false);
    requests.take(reset(2), false);
    requests.take(field(3), true);
    expect(calls).toEqual(["field", "reset", "field"]);
  });

  it("does nothing for the same id again, also when only the motion setting changes", () => {
    const { rig, calls } = fakeRig();
    const requests = createCameraRequests(rig);
    requests.take(null, false);
    requests.take(reset(1), false);
    requests.take(reset(1), false);
    requests.take(reset(1), true);
    expect(calls).toEqual(["reset"]);
  });

  it("under reduced motion lands Reset at once on the hero pose, and runs the rig's own reduced tour", () => {
    const { rig, calls } = fakeRig();
    const requests = createCameraRequests(rig);
    requests.take(null, true);
    requests.take(reset(1), true);
    requests.take(tour(2), true);
    expect(calls).toEqual(["pose:hero:instant", "tour"]);
  });

  it("acts on a new id after the cockpit store was reset and its ids restarted", () => {
    const { rig, calls } = fakeRig();
    const requests = createCameraRequests(rig);
    requests.take(tour(5), false);
    requests.take(null, false);
    requests.take(tour(1), false);
    expect(calls).toEqual(["tour"]);
  });

  it("brings the camera home with the rig's move, or a cut to the hero pose under reduced motion", () => {
    const full = fakeRig();
    returnToHero(full.rig, false);
    expect(full.calls).toEqual(["reset"]);
    const reduced = fakeRig();
    returnToHero(reduced.rig, true);
    expect(reduced.calls).toEqual(["pose:hero:instant"]);
  });
});
