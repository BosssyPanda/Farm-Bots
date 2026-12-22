import { act, render, screen } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { readHandoffEnvelope } from "@/app/dev/playback/envelopes";
import { FieldBoard } from "@/components/world/fallback/FieldBoard";
import { IslandScene } from "@/components/world/islands/IslandScene";
import { WORLD_STRINGS, islandSceneLabel } from "@/components/world/worldStrings";
import { diorama } from "@/lib/design/tokens";
import { FarmModel, farmModelOf } from "@/lib/sim/farmModel";
import { FREE_PLOT_START, type ReplayRun } from "@/lib/sim/types";
import { attachPlayback, detachPlayback, seekPlayback } from "@/lib/stores/playback";
import { isRunShown } from "@/lib/stores/runShown";
import { clearSelection, pinTile } from "@/lib/stores/selection";
import { readHandMadeRun } from "./helpers/handMade";

const LABEL = islandSceneLabel("Home Farm");

function replayOf(run: ReplayRun): { readonly clock: FarmModel; readonly display: FarmModel } {
  return { clock: farmModelOf(run), display: farmModelOf(run) };
}

function envelopeOne(): ReplayRun {
  const run = readHandoffEnvelope("1-ok-mix").run;
  if (run === null) throw new Error("envelope 1 has a run");
  return { ...run, start: FREE_PLOT_START };
}

function fillOf(container: HTMLElement, key: string): string | null {
  const tile = container.querySelector(`[data-tile="${key}"]`);
  if (tile === null) throw new Error(`no tile ${key}`);
  return tile.getAttribute("fill");
}

afterEach(() => {
  detachPlayback();
  clearSelection();
});

describe("FieldBoard: the 2D board for WebGL off or lost", () => {
  it("draws one rect per tile, 96 on the free plot, as one named image with the notice", () => {
    const { clock, display } = replayOf(envelopeOne());
    const { container } = render(createElement(FieldBoard, { display, clock, label: LABEL }));
    expect(container.querySelectorAll("[data-tile]")).toHaveLength(96);
    expect(screen.getByRole("img", { name: LABEL })).toBeInTheDocument();
    expect(screen.getByText(WORLD_STRINGS.boardNotice)).toBeInTheDocument();
  });

  it("colours tiles by crop from the diorama tokens, starting from the run's start frame", () => {
    const { clock, display } = replayOf(readHandMadeRun("start-frame/ripe-start.json"));
    const { container } = render(createElement(FieldBoard, { display, clock, label: LABEL }));
    expect(container.querySelectorAll("[data-tile]")).toHaveLength(15);
    expect(fillOf(container, "1,0")).toBe(diorama.wheat);
    expect(fillOf(container, "2,0")).toBe(diorama.sun);
    expect(fillOf(container, "4,0")).toBe(diorama.accent);
    expect(fillOf(container, "0,2")).toBe(diorama.ok);
    expect(fillOf(container, "3,1")).toBe(diorama.soil);
  });

  it("says the run has been shown when its last frame is on the board, so RIGHT and the results come at once", () => {
    const run = readHandMadeRun("start-frame/ripe-start.json");
    const { clock, display } = replayOf(run);
    render(createElement(FieldBoard, { display, clock, label: LABEL }));
    act(() => {
      attachPlayback(clock);
      seekPlayback(run.frames.length - 2);
    });
    expect(isRunShown(clock)).toBe(false);
    act(() => seekPlayback(run.frames.length - 1));
    expect(isRunShown(clock)).toBe(true);
  });

  it("follows the page's frame once its clock is attached, Bossy included", () => {
    const run = readHandMadeRun("start-frame/ripe-start.json");
    const { clock, display } = replayOf(run);
    const { container } = render(createElement(FieldBoard, { display, clock, label: LABEL }));
    const bossy = (): readonly (string | null)[] => {
      const marker = container.querySelector("[data-bossy]");
      return [marker?.getAttribute("cx") ?? null, marker?.getAttribute("cy") ?? null];
    };
    expect(bossy()).toEqual(["0.5", "0.5"]);
    act(() => {
      attachPlayback(clock);
      seekPlayback(run.frames.length - 1);
    });
    expect(fillOf(container, "1,0")).toBe(diorama.soil);
    expect(fillOf(container, "2,1")).toBe(diorama.wheat);
    display.seek(run.frames.length - 1);
    expect(bossy()).toEqual([String(display.droneX + 0.5), String(display.droneY + 0.5)]);
  });

  it("outlines the pinned tiles", () => {
    const { clock, display } = replayOf(envelopeOne());
    const { container } = render(createElement(FieldBoard, { display, clock, label: LABEL }));
    act(() => {
      pinTile({ x: 3, y: 2 });
    });
    expect(container.querySelector('[data-pin="3,2"]')).not.toBeNull();
  });
});

describe("IslandScene without WebGL", () => {
  it("shows the board as the picture, with no focusable 3D region and nothing busy", () => {
    const { clock, display } = replayOf(envelopeOne());
    const { container } = render(createElement(IslandScene, { islandId: "home-farm", clock, display, forceNoWebGL: true }));
    expect(container.querySelectorAll("[data-tile]")).toHaveLength(96);
    expect(container.querySelector("canvas")).toBeNull();
    expect(screen.queryByRole("application")).toBeNull();
    const region = container.querySelector('[data-island="home-farm"]');
    expect(region).toHaveAttribute("aria-busy", "false");
    expect(screen.getByRole("img", { name: LABEL })).toBeInTheDocument();
  });
});
