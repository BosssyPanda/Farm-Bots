import { act, render, screen } from "@testing-library/react";
import { createElement, type ReactElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BlockyIslandProps } from "@/components/world/host/BlockyIsland";
import type { IslandContentsProps } from "@/components/world/islands/IslandContents";
import type { MapContentsProps } from "@/components/world/map/MapContents";
import { WorldStage } from "@/components/world/stage/WorldStage";
import { NO_INSETS, type WorldInsets } from "@/components/world/stage/insets";
import { WORLD_STRINGS, islandSceneLabel } from "@/components/world/worldStrings";
import { FREE_PLOT_START } from "@/lib/sim/types";
import { useMapView } from "@/lib/stores/mapView";
import { usePlainStage } from "@/lib/stores/plainStage";
import { detachPlayback, pausePlayback, usePlaybackStore } from "@/lib/stores/playback";
import type { RunPhase, StageReplay } from "@/lib/stores/session";
import { REAL_HARVEST_FRAMES, realHarvestRun } from "./helpers/realRuns";

/** What the mocks below read and record; reset before every test. */
const STAGE_SKY = vi.hoisted(() => Object.freeze({ time: "golden", cycle: false, weather: "clear" } as const));
const probe = vi.hoisted(() => ({
  pathname: "/map",
  webgl: true as boolean,
  /** The window the stage sees: its width (the plain pages need 1024) and the OS reduce-motion setting. */
  width: 1440,
  reduce: false,
  canvasMounts: 0,
  islandMounts: [] as string[],
  islandProps: null as unknown,
  blockyProps: null as unknown,
  mapProps: null as unknown,
  insets: null as unknown,
  runPhase: "idle" as string,
  replay: { run: null, islandId: null, key: "none", autoplay: false } as unknown,
}));

/** Every island has a block look now. These tests still cover the stand-in an island without one gets, so Signal Lighthouse's scene is taken away here. */
vi.mock("@/components/world/islands/blockyScenes", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/components/world/islands/blockyScenes")>();
  const scenes = Object.fromEntries(Object.entries(real.BLOCKY_SCENES).filter(([id]) => id !== "signal-lighthouse"));
  return { ...real, BLOCKY_SCENES: Object.freeze(scenes) };
});
vi.mock("next/navigation", () => ({ usePathname: () => probe.pathname }));
vi.mock("@/components/world/stage/LazyStageCanvas", async () => ({
  LazyStageCanvas: (await import("@/components/world/stage/StageCanvas")).StageCanvas,
}));
vi.mock("@/components/world/fallback/webgl", () => ({
  useWebGL: () => probe.webgl,
  probeWebGL2: () => Promise.resolve(probe.webgl),
}));
vi.mock("@/components/world/scene/useReducedMotion", () => ({ useReducedMotion: () => false }));
vi.mock("@/components/world/stage/stageInputs", () => ({
  useStageMapHighlight: () => "archive-tower",
  useStageWorldInsets: () => probe.insets,
  useStageSuggestedNext: () => "market-town",
  useStageRunPhase: () => probe.runPhase,
  useStageReplay: () => probe.replay,
  useStageReplyPassed: () => false,
  useStageCameraRequest: () => null,
  useStageFieldView: () => false,
  useStageFieldPlot: () => null,
  useStageAskedTiles: () => null,
  useStageWrongTiles: () => null,
  useStageSky: () => STAGE_SKY,
}));
vi.mock("@/components/world/scene/WorldCanvas", async () => {
  const react = await import("react");
  function WorldCanvas({ children }: { readonly children: ReactNode }): ReactElement {
    react.useEffect(() => {
      probe.canvasMounts += 1;
    }, []);
    return react.createElement("div", { "data-canvas": "" }, children);
  }
  return { WorldCanvas, ISLAND_CLIP: { near: 0.5, far: 400 } };
});
vi.mock("@/components/world/stage/lazyContents", async () => {
  const react = await import("react");
  function LazyIslandContents(props: IslandContentsProps): ReactElement {
    probe.islandProps = props;
    const { islandId, onReady } = props;
    react.useEffect(() => {
      probe.islandMounts.push(islandId);
      onReady(true);
      return () => onReady(false);
    }, [islandId, onReady]);
    return react.createElement("div", { "data-contents": `island:${islandId}` });
  }
  function LazyBlockyContents(props: BlockyIslandProps): ReactElement {
    probe.blockyProps = props;
    const { islandId, onReady } = props;
    react.useEffect(() => {
      probe.islandMounts.push(`blocky:${islandId}`);
      onReady?.(true);
      return () => onReady?.(false);
    }, [islandId, onReady]);
    return react.createElement("div", { "data-contents": `blocky:${islandId}` });
  }
  function LazyMapContents(props: MapContentsProps): ReactElement {
    probe.mapProps = props;
    const { onPlaced } = props;
    react.useEffect(() => {
      onPlaced(true);
      return () => onPlaced(false);
    }, [onPlaced]);
    return react.createElement("div", { "data-contents": "map" });
  }
  return { LazyIslandContents, LazyBlockyContents, LazyMapContents };
});

/** The islands the server lets a player enter in these tests: Home Farm only, so any other island's game screen is coming-soon. */
const OPEN_ISLANDS = ["home-farm"] as const;

/** Renders the stage on `pathname`; `go` moves it to another route in place, as a client navigation does. */
function stageAt(pathname: string): { readonly container: HTMLElement; readonly go: (next: string) => void } {
  probe.pathname = pathname;
  const view = render(createElement(WorldStage, { openIslands: OPEN_ISLANDS }));
  return {
    container: view.container,
    go: (next) => {
      probe.pathname = next;
      view.rerender(createElement(WorldStage, { openIslands: OPEN_ISLANDS }));
    },
  };
}

const contents = (container: HTMLElement): string | null => container.querySelector("[data-contents]")?.getAttribute("data-contents") ?? null;
const islandProps = (): IslandContentsProps => probe.islandProps as IslandContentsProps;
const blockyProps = (): BlockyIslandProps => probe.blockyProps as BlockyIslandProps;

beforeEach(() => {
  Object.assign(probe, {
    pathname: "/map",
    webgl: true,
    width: 1440,
    reduce: false,
    canvasMounts: 0,
    islandMounts: [],
    islandProps: null,
    blockyProps: null,
    mapProps: null,
    insets: NO_INSETS,
    runPhase: "idle",
    replay: { run: null, islandId: null, key: "reply-0", autoplay: false } satisfies StageReplay,
  });
  useMapView.setState({ at: null, to: null, phase: "opening" });
  usePlainStage.setState({ island: null, ready: false });
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("min-width") ? probe.width >= 1024 : query.includes("reduced-motion") ? probe.reduce : false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  vi.stubGlobal("requestIdleCallback", (run: () => void) => {
    run();
    return 1;
  });
  vi.stubGlobal("cancelIdleCallback", () => undefined);
  vi.stubGlobal("requestAnimationFrame", () => 0);
  vi.stubGlobal("cancelAnimationFrame", () => undefined);
});

afterEach(() => {
  pausePlayback();
  detachPlayback();
  vi.unstubAllGlobals();
});

describe("WorldStage: one canvas for the World Map and the islands", () => {
  it.each(["/", "/dev/world", "/island/atlantis"])("draws nothing and mounts no canvas on %s", (pathname) => {
    const { container } = stageAt(pathname);
    expect(container).toBeEmptyDOMElement();
    expect(probe.canvasMounts).toBe(0);
  });

  it("keeps one canvas mounted from the map to an island and back, swapping only its contents", () => {
    // A coming-soon island's page draws that island itself, running beside its paper (stageView.ts "plain").
    const { container, go } = stageAt("/map");
    go("/island/market-town");
    expect(contents(container)).toBe("blocky:market-town");
    go("/dev/island/home-farm");
    expect(contents(container)).toBe("blocky:home-farm");
    go("/settings");
    expect(contents(container)).toBe("blocky:home-farm");
    go("/map");
    expect(probe.canvasMounts).toBe(1);
  });

  it("mounts each island's contents fresh, in the same canvas: Home Farm in its block look, the rest as stand-ins", () => {
    const { go } = stageAt("/dev/island/home-farm");
    go("/dev/island/signal-lighthouse");
    go("/dev/island/home-farm");
    expect(probe.islandMounts).toEqual(["blocky:home-farm", "signal-lighthouse", "blocky:home-farm"]);
    expect(probe.canvasMounts).toBe(1);
  });

  it("draws a coming-soon island itself, running but never playable: no application, no keys, no stand-in scene", () => {
    const { container } = stageAt("/island/market-town");
    expect(contents(container)).toBe("blocky:market-town");
    expect(probe.islandMounts).toEqual(["blocky:market-town"]);
    expect(container.querySelector("[data-stage-view]")).toHaveAttribute("data-stage-view", "island");
    expect(screen.queryByRole("application")).toBeNull();
    expect(container.querySelector("[data-tile]")).toBeNull();
  });

  it("draws the running island beside the settings paper: the one the map stood on, Home Farm first", () => {
    const { container } = stageAt("/settings");
    expect(contents(container)).toBe("blocky:home-farm");
    expect(probe.canvasMounts).toBe(1);
  });

  it.each(["/settings", "/island/market-town"])("mounts no canvas on %s under 1024 px, or with motion turned down (the still stays)", (pathname) => {
    probe.width = 1000;
    const narrow = stageAt(pathname);
    expect(narrow.container).toBeEmptyDOMElement();
    narrow.container.remove();
    probe.width = 1440;
    probe.reduce = true;
    const reduced = stageAt(pathname);
    expect(reduced.container).toBeEmptyDOMElement();
    expect(probe.canvasMounts).toBe(0);
  });

  it("mounts Home Farm's block island on /island/home-farm, opened by the play side's gate (its kit screen runs real code)", () => {
    const { container } = stageAt("/island/home-farm");
    expect(contents(container)).toBe("blocky:home-farm");
    expect(probe.islandMounts).toEqual(["blocky:home-farm"]);
  });

  it("frames the island beside the paper by what the paper covers, not by the kit's panels, and names it to no reader", () => {
    probe.insets = { top: 56, right: 420, bottom: 120, left: 360 } satisfies WorldInsets;
    const { container } = stageAt("/settings");
    expect(blockyProps()).toMatchObject({ reserve: 684, reserveTop: 76, reserveBottom: 0, reserveLeft: 0 });
    expect(container.querySelector("[data-stage-view]")).toHaveAttribute("aria-hidden", "true");
    stageAt("/island/market-town");
    expect(blockyProps()).toMatchObject({ reserve: 526, reserveTop: 76 });
  });

  it("makes an island a focusable application, busy until it is drawn, with the run phase and insets", () => {
    probe.runPhase = "waiting" satisfies RunPhase;
    stageAt("/dev/island/signal-lighthouse");
    const region = screen.getByRole("application", { name: islandSceneLabel("Signal Lighthouse") });
    expect(region).toHaveAttribute("tabindex", "0");
    expect(region).toHaveAttribute("aria-busy", "false");
    expect(islandProps()).toMatchObject({ islandId: "signal-lighthouse", runPhase: "waiting", insets: NO_INSETS });
  });

  it("draws Home Farm's approved block look on /dev/island/home-farm, framed clear of the kit's right inset", () => {
    probe.insets = { top: 56, right: 440, bottom: 0, left: 0 } satisfies WorldInsets;
    stageAt("/dev/island/home-farm");
    const region = screen.getByRole("application", { name: islandSceneLabel("Home Farm") });
    expect(region).toHaveAttribute("aria-busy", "false");
    expect(blockyProps()).toMatchObject({ islandId: "home-farm", reserve: 440, plot: { width: FREE_PLOT_START.width, height: FREE_PLOT_START.height } });
    expect(probe.islandProps).toBeNull();
  });
});

describe("WorldStage replays a reply only on its own island", () => {
  it("replays the reply on its island and autoplays it once the island is drawn", () => {
    probe.replay = { run: realHarvestRun(), islandId: "home-farm", key: "reply-1", autoplay: true } satisfies StageReplay;
    stageAt("/dev/island/home-farm");
    expect(usePlaybackStore.getState().target.frameCount).toBe(REAL_HARVEST_FRAMES);
    expect(usePlaybackStore.getState().playing).toBe(true);
    // The block island tills the run's plot (8 x 3) when it is built.
    expect(blockyProps().plot).toEqual({ width: 8, height: 3 });
  });

  it("shows another island's empty start, and the map's, without playing anything", () => {
    probe.replay = { run: realHarvestRun(), islandId: "home-farm", key: "reply-1", autoplay: true } satisfies StageReplay;
    const { go } = stageAt("/dev/island/signal-lighthouse");
    expect(islandProps().replay.clock.frameCount).toBe(0);
    expect(islandProps().replay.clock.plot).toEqual({ width: FREE_PLOT_START.width, height: FREE_PLOT_START.height });
    expect(usePlaybackStore.getState().playing).toBe(false);
    act(() => go("/map"));
    expect(usePlaybackStore.getState().frameCount).toBe(0);
    expect(usePlaybackStore.getState().playing).toBe(false);
  });
});

describe("WorldStage without WebGL", () => {
  beforeEach(() => {
    probe.webgl = false;
  });

  it("draws an island as the 2D board, a picture and not an application, and mounts no canvas", () => {
    const { container } = stageAt("/dev/island/home-farm");
    expect(container.querySelectorAll("[data-tile]")).toHaveLength(96);
    expect(screen.getByRole("img", { name: islandSceneLabel("Home Farm") })).toBeInTheDocument();
    expect(screen.queryByRole("application")).toBeNull();
    expect(probe.canvasMounts).toBe(0);
  });

  it("plays a run on the board at once: no 3D island ever comes, and RIGHT waits for the end of the run", () => {
    probe.replay = { run: realHarvestRun(), islandId: "home-farm", key: "reply-1", autoplay: true } satisfies StageReplay;
    stageAt("/dev/island/home-farm");
    expect(usePlaybackStore.getState().target.frameCount).toBe(REAL_HARVEST_FRAMES);
    expect(usePlaybackStore.getState().playing).toBe(true);
  });

  it("draws the map as its sky only", () => {
    const { container } = stageAt("/map");
    expect(screen.getByRole("img", { name: WORLD_STRINGS.mapLabel })).toBeInTheDocument();
    expect(container.querySelector("[data-tile]")).toBeNull();
    expect(probe.canvasMounts).toBe(0);
  });
});
