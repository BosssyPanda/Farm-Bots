// @vitest-environment node
// The own farm stands on Home Farm's whole field (12 by 8 tiles). A challenge played before leaves its own small plot in the same running
// world, so the farm's number boards and camera followed that plot until the field was laid again (found playing as a new player, 2026-12-23).
import { describe, expect, it, vi } from "vitest";
import { createStage } from "@/components/world/islands/home-farm/blockyWorld";
import type { IslandStageHost } from "@/components/world/host/islandScene";

vi.mock("@/components/world/host/fieldPad", () => ({
  fieldPadLayout: (_site: unknown, plot: { width: number; height: number }) => ({ cropField: {}, ctxField: { x0: -6, z0: 1, cols: plot.width, rows: plot.height } }),
  meshFieldPad: () => ({}),
}));

function stageAfter(cols: number, rows: number) {
  const field = { x0: -6, z0: 1, cols, rows };
  const setField = vi.fn((next: { ctx: typeof field }) => void Object.assign(field, next.ctx));
  const host = {
    ctx: { field },
    world: { crops: {}, setField, bossy: {} },
    payload: { islandId: "home-farm", site: { field: { cols: 12, rows: 8 }, fall: null, petals: null, coop: null, fieldLayer: null } },
    bus: { emit: vi.fn(), on: vi.fn(() => () => undefined) },
    resetVictory: vi.fn(),
    returnToHero: vi.fn(),
  } as unknown as IslandStageHost;
  return { stage: createStage(host), field, setField };
}

describe("Home Farm's whole field", () => {
  it("is laid again after a challenge on a small plot", () => {
    const { stage, field, setField } = stageAfter(7, 1);
    stage.wholeField?.();
    expect(setField).toHaveBeenCalledTimes(1);
    expect([field.cols, field.rows]).toEqual([12, 8]);
  });

  it("is left alone when it lies there already", () => {
    const { stage, setField } = stageAfter(12, 8);
    stage.wholeField?.();
    expect(setField).not.toHaveBeenCalled();
  });
});
