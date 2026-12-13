// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";
import { requestCamera, resetCockpit, selectCameraRequest, useCockpitStore } from "@/lib/stores/cockpit";

afterEach(() => {
  resetCockpit();
});

const request = () => selectCameraRequest(useCockpitStore.getState());

describe("camera requests: the kit's Tour and Reset view, for [world]'s camera", () => {
  it("starts with none, and numbers every request so the same one twice is two requests", () => {
    expect(request()).toBeNull();
    requestCamera("reset");
    expect(request()).toEqual({ kind: "reset", id: 1 });
    requestCamera("reset");
    expect(request()).toEqual({ kind: "reset", id: 2 });
    requestCamera("tour");
    expect(request()).toEqual({ kind: "tour", id: 3 });
  });
});
