// The island world's chunks start loading together, once, when the island page's code runs (cold-load check).
import { beforeEach, describe, expect, it, vi } from "vitest";

const loads = vi.hoisted(() => ({ stage: 0, canvas: 0, island: 0 }));
vi.mock("@/components/world/stage/WorldStage", () => ((loads.stage += 1), { WorldStage: () => null }));
vi.mock("@/components/world/stage/StageCanvas", () => ((loads.canvas += 1), { StageCanvas: () => null }));
vi.mock("@/components/world/host/BlockyIsland", () => ((loads.island += 1), { BlockyIsland: () => null }));

import { preloadIslandWorld, resetIslandWorldPreload } from "@/components/world/stage/preloadIslandWorld";

beforeEach(() => resetIslandWorldPreload());

describe("preloadIslandWorld", () => {
  it("fetches the stage, its canvas and the block island together, and only once", async () => {
    preloadIslandWorld();
    preloadIslandWorld();
    await vi.waitFor(() => expect(loads).toEqual({ stage: 1, canvas: 1, island: 1 }));
  });
});
