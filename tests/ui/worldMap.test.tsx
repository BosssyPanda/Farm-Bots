import { act, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import MapPage, { metadata } from "@/app/map/page";
import { SHELL_COPY } from "@/components/screens/copy";
import { MAP_COPY } from "@/components/screens/map/copy";
import { placeLabel } from "@/components/screens/map/placeLabel";
import { WorldMapScreen, type MapIsland } from "@/components/screens/map/WorldMapScreen";
import styles from "@/components/screens/shell.module.css";
import { selectMapHighlight, useCockpitStore } from "@/lib/stores/cockpit";
import { FakeResizeObserver } from "./lib/fakeResizeObserver";
import { ISLAND_IDS, resetAvailability, setPlayable } from "./lib/registryMock";
import { resetShellState, stubShellGlobals } from "./lib/shellEnv";

interface Viewport {
  readonly width: number;
  readonly height: number;
}

/** Spread-out anchors well inside a 1280 x 640 world view, so no label is clamped. */
const camera = vi.hoisted(() => ({ calls: [] as Viewport[] }));
const anchorOf = (index: number): { x: number; y: number } => ({ x: 100 + index * 120, y: 200 + (index % 2) * 100 });

vi.mock("@/lib/audio/bus", () => ({ getAudioBus: () => ({ playSfx: () => undefined, unlock: async () => "running" }) }));
vi.mock("@/components/screens/worldStage", () => import("./lib/worldStageMock"));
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

beforeEach(() => {
  stubShellGlobals();
});

afterEach(() => {
  resetShellState();
  resetAvailability();
  camera.calls.length = 0;
});

const islandLinks = (): HTMLElement[] =>
  within(screen.getByRole("navigation", { name: MAP_COPY.islandsLabel })).getAllByRole("link");
const highlighted = (): string | null => selectMapHighlight(useCockpitStore.getState());
const worldView = (): HTMLElement => {
  const view = document.querySelector<HTMLElement>("[data-world-view]");
  if (!view) throw new Error("the map has no world view");
  return view;
};

describe("/map, with every island coming soon (today's ruling)", () => {
  it("lists the 9 islands in unlock order, none enterable: a lock, a Coming soon tag, no href", () => {
    render(<MapPage />);
    const links = islandLinks();
    expect(links.map((link) => link.closest("li")?.getAttribute("data-island"))).toEqual(ISLAND_IDS);
    for (const link of links) {
      expect(link).not.toHaveAttribute("href");
      expect(link).toHaveAttribute("aria-disabled", "true");
      expect(link).toHaveAttribute("tabindex", "0");
      expect(within(link).getByText(MAP_COPY.comingSoonTag)).toBeInTheDocument();
      expect(link.querySelector('svg[data-icon="lock"]')).not.toBeNull();
      expect(within(link).queryByText(MAP_COPY.nextTag)).toBeNull();
    }
    expect(links[0]).toHaveAccessibleName("Home Farm, Coming soon, 0 of 12 concepts done");
    expect(links[7]).toHaveAccessibleName("Hedge Maze, Coming soon, HL, 0 of 2 concepts done, higher level");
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

  it("mounts no scene of its own: the AppShell's world layer holds [world]'s stage", () => {
    const { container } = render(<MapPage />);
    expect(container.querySelectorAll('[data-testid="world-stage"]')).toHaveLength(1);
    expect(screen.getByTestId("world-stage").closest('[data-layer="world"]')).not.toBeNull();
    expect(worldView().className).toBe(styles.worldView);
    expect(within(screen.getByRole("banner")).getByText(SHELL_COPY.fixtureChip)).toBeVisible();
  });
});

describe("/map with playable islands", () => {
  it("links each to its island view, marks the suggested one Next and tags the HL ones", () => {
    setPlayable(...ISLAND_IDS);
    render(<MapPage />);
    const links = islandLinks();
    expect(links.map((link) => link.getAttribute("href"))).toEqual(ISLAND_IDS.map((id) => `/island/${id}`));
    expect(links[0]).toHaveAccessibleName("Home Farm, Next, 0 of 12 concepts done, suggested next");
    expect(links[1]).toHaveAccessibleName("Market Town, 0 of 5 concepts done");
    expect(links[8]).toHaveAccessibleName("Observatory, HL, 0 of 13 concepts done, higher level");
    expect(links.filter((link) => within(link).queryByText(MAP_COPY.nextTag))).toHaveLength(1);
    expect(links.filter((link) => within(link).queryByText(MAP_COPY.hlTag)).map((link) => link.getAttribute("href"))).toEqual([
      "/island/hedge-maze",
      "/island/observatory",
    ]);
    expect(links[0].querySelector('svg[data-progress="0/12"]')).not.toBeNull();
  });

  it("never marks a coming-soon island Next, even when the progress suggests it", () => {
    setPlayable("market-town");
    render(<MapPage />);
    const [home, market] = islandLinks();
    expect(home).toHaveAccessibleName("Home Farm, Coming soon, 0 of 12 concepts done");
    expect(market).toHaveAttribute("href", "/island/market-town");
    expect(screen.queryByText(MAP_COPY.nextTag)).toBeNull();
  });
});

describe("/map labels and highlight", () => {
  it("keeps labels hidden until the world view is measured, then places each in its box", () => {
    render(<MapPage />);
    const items = islandLinks().map((link) => link.closest("li"));
    for (const item of items) expect(item?.className).toContain("invisible");
    act(() => FakeResizeObserver.of(worldView()).resize(1280, 640));
    expect(camera.calls.at(-1)).toEqual({ width: 1280, height: 640 });
    items.forEach((item, index) => {
      const { x, y } = anchorOf(index);
      expect(item?.className).not.toContain("invisible");
      expect(item).toHaveStyle({ left: `${x - 74}px`, top: `${y - 16}px`, width: "148px", height: "64px" });
    });
  });

  it("writes the island under the pointer or keyboard focus to the cockpit store, the pointer first", () => {
    const { unmount } = render(<MapPage />);
    const links = islandLinks();
    expect(highlighted()).toBeNull();
    fireEvent.focus(links[4]);
    expect(highlighted()).toBe(ISLAND_IDS[4]);
    fireEvent.pointerEnter(links[2]);
    expect(highlighted()).toBe(ISLAND_IDS[2]);
    fireEvent.pointerLeave(links[2]);
    expect(highlighted()).toBe(ISLAND_IDS[4]);
    fireEvent.blur(links[4]);
    expect(highlighted()).toBeNull();
    fireEvent.pointerEnter(links[6]);
    unmount();
    expect(highlighted()).toBeNull();
  });
});

describe("a locked island label", () => {
  it("shows a lock, has no href and is aria-disabled", () => {
    const islands: readonly MapIsland[] = [
      { id: "home-farm", name: "Home Farm", hlOnly: false, locked: false, availability: "playable", done: 2, total: 12 },
      { id: "market-town", name: "Market Town", hlOnly: false, locked: true, availability: "playable", done: 0, total: 5 },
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
