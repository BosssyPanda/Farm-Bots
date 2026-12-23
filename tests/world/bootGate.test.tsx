import { act, cleanup, render } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Gate = typeof import("@/components/world/stage/BootGate");
type Hub = typeof import("@/components/world/stage/loadingHub");
type Stage = typeof import("@/lib/stores/plainStage");

let gate: Gate;
let hub: Hub;
let stage: Stage;
const up = (): boolean => document.getElementById("island-boot") !== null;

beforeEach(async () => {
  vi.resetModules();
  gate = await import("@/components/world/stage/BootGate");
  hub = await import("@/components/world/stage/loadingHub");
  stage = await import("@/lib/stores/plainStage");
});
afterEach(cleanup);

const page = () => (
  <gate.BootGate>
    <div id="island-boot" />
  </gate.BootGate>
);

describe("the first picture of an island's page", () => {
  it("is in the page's own HTML and stays until the loading page has taken over", () => {
    expect(renderToString(page())).toContain("island-boot");
    render(page());
    expect(up()).toBe(true);
    act(() => hub.endBoot());
    expect(up()).toBe(false);
  });

  it("never stands in front of a world that is drawn already: from the map, by Play or Practice, it does not come at all", () => {
    act(() => stage.usePlainStage.getState().setReady(true));
    render(page());
    expect(up()).toBe(false);
  });

  it("goes when the world is drawn, whoever forgot to say so", () => {
    render(page());
    expect(up()).toBe(true);
    act(() => stage.usePlainStage.getState().setReady(true));
    expect(up()).toBe(false);
  });

  it("does not come back on the next island", () => {
    const { unmount } = render(page());
    act(() => hub.endBoot());
    unmount();
    render(page());
    expect(up()).toBe(false);
  });
});
