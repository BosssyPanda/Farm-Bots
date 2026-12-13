import { act, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import MapPage, { metadata } from "@/app/map/page";
import { SHELL_COPY } from "@/components/screens/copy";
import { MAP_COPY } from "@/components/screens/map/copy";
import { placeLabel } from "@/components/screens/map/placeLabel";
import { WorldMapScreen, type MapIsland } from "@/components/screens/map/WorldMapScreen";
import { FakeResizeObserver } from "./lib/fakeResizeObserver";
import { ISLAND_IDS } from "./lib/registryMock";

interface Viewport {
  readonly width: number;
  readonly height: number;
}

/** Spread-out anchors well inside a 1280 x 640 container, so no label is clamped. */
const camera = vi.hoisted(() => ({ calls: [] as Viewport[] }));
const anchorOf = (index: number): { x: number; y: number } => ({ x: 100 + index * 120, y: 200 + (index % 2) * 100 });

vi.mock("@/lib/audio/bus", () => ({ getAudioBus: () => ({ playSfx: () => undefined, unlock: async () => "running" }) }));
vi.mock("@/components/world/islands/registry", () => import("./lib/registryMock"));
vi.mock("@/components/world/map/mapCamera", async () => {
  const { ISLAND_IDS: ids } = await import("./lib/registryMock");
  return {
    MAP_LABEL_BOX: { width: 148, height: 64, top: -16 },
    MAP_EDGE_SPARE_PX: 16,
    mapAnchors: (viewport: Viewport) => {
      camera.calls.push(viewport);
      return Object.fromEntries(ids.map((id, index) => [id, { ...anchorOf(index), visible: true }]));
    },
  };
});
vi.mock("@/components/screens/map/worldScene", () => ({
  LazyWorldMapScene: ({ highlighted, suggested, className }: { highlighted: string | null; suggested: string | null; className?: string }) => (
    <div data-testid="map-scene" data-highlighted={highlighted ?? ""} data-suggested={suggested ?? ""} className={className} />
  ),
}));

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
});

afterEach(() => {
  vi.unstubAllGlobals();
  FakeResizeObserver.reset();
  camera.calls.length = 0;
});

const islandLinks = (): HTMLElement[] =>
  within(screen.getByRole("navigation", { name: MAP_COPY.islandsLabel })).getAllByRole("link");
const scene = (): HTMLElement => screen.getByTestId("map-scene");

describe("/map", () => {
  it("lists the 9 islands as links in unlock order, each to its island view", () => {
    render(<MapPage />);
    const links = islandLinks();
    expect(links.map((link) => link.getAttribute("href"))).toEqual(ISLAND_IDS.map((id) => `/island/${id}`));
    expect(links[0]).toHaveAccessibleName("Home Farm, Next, 0 of 12 concepts done, suggested next");
    expect(links[1]).toHaveAccessibleName("Market Town, 0 of 5 concepts done");
    expect(links[7]).toHaveAccessibleName("Hedge Maze, HL, 0 of 2 concepts done, higher level");
    expect(links[8]).toHaveAccessibleName("Observatory, HL, 0 of 13 concepts done, higher level");
    expect(metadata.title).toBe(MAP_COPY.pageTitle);
  });

  it("starts every label's accessible name with the words it shows, in display order (WCAG 2.5.3)", () => {
    render(<MapPage />);
    const words = (text: string): string[] => text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    for (const link of islandLinks()) {
      const shown = words(link.textContent ?? "");
      expect(shown.length).toBeGreaterThan(0);
      expect(words(link.getAttribute("aria-label") ?? "").slice(0, shown.length)).toEqual(shown);
    }
  });

  it("marks the suggested island Next, tags the HL islands, and shows the FIXTURE chip", () => {
    render(<MapPage />);
    const links = islandLinks();
    expect(within(links[0]).getByText(MAP_COPY.nextTag)).toBeInTheDocument();
    expect(links.filter((link) => within(link).queryByText(MAP_COPY.nextTag))).toHaveLength(1);
    expect(links.filter((link) => within(link).queryByText(MAP_COPY.hlTag)).map((link) => link.getAttribute("href"))).toEqual([
      "/island/hedge-maze",
      "/island/observatory",
    ]);
    expect(links[0].querySelector('svg[data-progress="0/12"]')).not.toBeNull();
    expect(within(screen.getByRole("banner")).getByText(SHELL_COPY.fixtureChip)).toBeVisible();
    expect(scene()).toHaveAttribute("data-suggested", "home-farm");
  });

  it("keeps labels hidden until the container is measured, then places each in its box", () => {
    render(<MapPage />);
    const items = islandLinks().map((link) => link.closest("li"));
    for (const item of items) expect(item?.className).toContain("invisible");
    act(() => FakeResizeObserver.latest().resize(1280, 640));
    expect(camera.calls.at(-1)).toEqual({ width: 1280, height: 640 });
    items.forEach((item, index) => {
      const { x, y } = anchorOf(index);
      expect(item?.className).not.toContain("invisible");
      expect(item).toHaveStyle({ left: `${x - 74}px`, top: `${y - 16}px`, width: "148px", height: "64px" });
    });
  });

  it("highlights the island under the pointer or keyboard focus, the pointer first", () => {
    render(<MapPage />);
    const links = islandLinks();
    expect(scene()).toHaveAttribute("data-highlighted", "");
    fireEvent.focus(links[4]);
    expect(scene()).toHaveAttribute("data-highlighted", ISLAND_IDS[4]);
    fireEvent.pointerEnter(links[2]);
    expect(scene()).toHaveAttribute("data-highlighted", ISLAND_IDS[2]);
    fireEvent.pointerLeave(links[2]);
    expect(scene()).toHaveAttribute("data-highlighted", ISLAND_IDS[4]);
    fireEvent.blur(links[4]);
    expect(scene()).toHaveAttribute("data-highlighted", "");
  });
});

describe("a locked island label", () => {
  it("shows a lock, has no href and is aria-disabled", () => {
    const islands: readonly MapIsland[] = [
      { id: "home-farm", name: "Home Farm", hlOnly: false, locked: false, done: 2, total: 12 },
      { id: "market-town", name: "Market Town", hlOnly: false, locked: true, done: 0, total: 5 },
    ];
    const page: ReactElement = <WorldMapScreen islands={islands} suggested="home-farm" />;
    render(page);
    const locked = screen.getByRole("link", { name: "Market Town, 0 of 5 concepts done, locked" });
    expect(locked).toHaveAttribute("aria-disabled", "true");
    expect(locked).not.toHaveAttribute("href");
    expect(locked.querySelector('svg[data-icon="lock"]')).not.toBeNull();
    expect(screen.getByRole("link", { name: "Home Farm, Next, 2 of 12 concepts done, suggested next" })).toHaveAttribute(
      "href",
      "/island/home-farm",
    );
  });
});

describe("placeLabel", () => {
  const box = { width: 148, height: 64, top: -16 } as const;
  const viewport = { width: 1280, height: 640 };

  it("centres the box on the anchor, 16 px above it", () => {
    expect(placeLabel({ x: 500, y: 300, visible: true }, viewport, box)).toEqual({ left: 426, top: 284 });
  });

  it("clamps a box that would leave the container to a 16 px margin", () => {
    expect(placeLabel({ x: 10, y: 5, visible: false }, viewport, box)).toEqual({ left: 16, top: 16 });
    expect(placeLabel({ x: 1279, y: 639, visible: false }, viewport, box)).toEqual({ left: 1116, top: 560 });
  });

  it("refuses an anchor that is not a number", () => {
    expect(() => placeLabel({ x: Number.NaN, y: 0, visible: true }, viewport, box)).toThrow(RangeError);
  });
});
