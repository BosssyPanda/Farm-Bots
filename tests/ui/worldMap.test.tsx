import { act, fireEvent, screen, within } from "@testing-library/react";
import { renderWithKit as render } from "./lib/fixtureKitProvider";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import MapPage, { metadata } from "@/app/map/page";
import { SHELL_COPY } from "@/components/screens/copy";
import { MAP_COPY } from "@/components/screens/map/copy";
import { placeLabel } from "@/components/screens/map/placeLabel";
import { GLIDE_MS, SIGN_BOX, pictureAnchors } from "@/components/screens/map/mapArt";
import { WorldMapScreen, type MapIsland } from "@/components/screens/map/WorldMapScreen";
import { SAVE_COPY } from "@/components/screens/save/copy";
import styles from "@/components/screens/shell.module.css";
import { selectMapHighlight, useCockpitStore } from "@/lib/stores/cockpit";
import { setMotionOverride } from "@/lib/stores/settings";
import { openChallenge } from "@/lib/stores/session";
import { islandConceptCodes } from "@/lib/ui/concepts";
import { getObjective } from "@/lib/ui/content";
import { pageLoop } from "@/lib/ui/loop";
import { createFixtureKit } from "@/lib/ui/run/kit";
import { FakeResizeObserver } from "./lib/fakeResizeObserver";
import { setTestKit } from "./lib/kitMock";
import { ISLAND_IDS, resetAvailability, setPlayable } from "./lib/registryMock";
import { fakeSaveStore, freshSave, kitWithStore, snapshotOf, withConcept, withObjective } from "./lib/runFixtures";
import { resetShellState, stubShellGlobals } from "./lib/shellEnv";

const router = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("@/lib/audio/bus", () => ({ getAudioBus: () => ({ playSfx: () => undefined, unlock: async () => "running" }) }));
vi.mock("@/components/screens/worldStage", () => import("./lib/worldStageMock"));
vi.mock("@/components/world/islands/registry", () => import("./lib/registryMock"));
vi.mock("@/lib/ui/run/kit", async (importOriginal) => (await import("./lib/kitMock")).kitModule(importOriginal));
vi.mock("next/font/local", () => ({ default: (options: { readonly variable?: string }) => ({ className: "nf", variable: options.variable ?? "v", style: { fontFamily: "x" } }) }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/components/world/map/mapCamera", () => ({ MAP_LABEL_BOX: { width: 148, height: 64, top: -16 }, MAP_EDGE_SPARE_PX: 16 }));

beforeEach(() => {
  stubShellGlobals();
});

afterEach(() => {
  resetShellState();
  resetAvailability();
  vi.unstubAllEnvs();
  vi.useRealTimers();
  router.push.mockReset();
});

const islandLinks = (): HTMLElement[] =>
  within(screen.getByRole("navigation", { name: MAP_COPY.islandsLabel })).getAllByRole("link");
const highlighted = (): string | null => selectMapHighlight(useCockpitStore.getState());
const worldView = (): HTMLElement => {
  const view = document.querySelector<HTMLElement>("[data-world-view]");
  if (!view) throw new Error("the map has no world view");
  return view;
};

describe("/map on the production deployment, with every island but Home Farm coming soon (Market Town's island.json says live false)", () => {
  beforeEach(() => {
    vi.stubEnv("VERCEL_ENV", "production");
  });

  it("lists the 9 islands in unlock order; only Home Farm is enterable, the rest show a lock, a Coming soon tag and no href", () => {
    render(<MapPage />);
    const links = islandLinks();
    expect(links.map((link) => link.closest("li")?.getAttribute("data-island"))).toEqual(ISLAND_IDS);
    const [home, ...rest] = links;
    expect(home).toHaveAttribute("href", "/island/home-farm");
    expect(within(home).queryByText(MAP_COPY.comingSoonTag)).toBeNull();
    expect(home.querySelector('svg[data-icon="lock"]')).toBeNull();
    expect(home).toHaveAccessibleName("Home Farm, Next, 0 of 12 concepts done, suggested next");
    for (const link of rest) {
      expect(link).not.toHaveAttribute("href");
      expect(link).toHaveAttribute("aria-disabled", "true");
      expect(link).toHaveAttribute("tabindex", "0");
      expect(within(link).getByText(MAP_COPY.comingSoonTag)).toBeInTheDocument();
      expect(link.querySelector('svg[data-icon="lock"]')).not.toBeNull();
      expect(link.getAttribute("aria-label")).not.toContain(MAP_COPY.nextTag);
    }
    expect(links[7]).toHaveAccessibleName("Hedge Maze, Coming soon, HL, 0 of 2 concepts done, higher level");
    expect(metadata.title).toBe(MAP_COPY.pageTitle);
  });

  it("starts every label's accessible name with the words it shows, in display order (WCAG 2.5.3)", () => {
    render(<MapPage />);
    const words = (text: string): string[] => text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    for (const link of islandLinks()) {
      // the number chip (1 to 9) is the sign's place mark, not a word of its name
      const shown = words((link.textContent ?? "").replace(/^\d/, ""));
      expect(shown.length).toBeGreaterThan(0);
      expect(words(link.getAttribute("aria-label") ?? "").slice(0, shown.length)).toEqual(shown);
    }
  });

  it("draws the 9 islands as pictures over the world view and mounts no 3D stage", () => {
    const { container } = render(<MapPage />);
    expect(container.querySelectorAll('[data-testid="world-stage"]')).toHaveLength(0);
    expect(worldView().className).toBe(styles.worldView);
    act(() => FakeResizeObserver.of(worldView()).resize(1280, 640));
    expect(document.querySelectorAll("[data-island-art]")).toHaveLength(9);
    // The save is the live kit's, kept in browser storage: no FIXTURE wording on a player route (Update 5).
    const banner = within(screen.getByRole("banner"));
    expect(banner.queryByText(SHELL_COPY.fixtureChip)).toBeNull();
    expect(banner.queryByText(SHELL_COPY.fixtureTabOnly)).toBeNull();
  });
});

describe("/map progress, read from the save store", () => {
  it("shows each island's count and the suggested island from the save, and follows the save", () => {
    setPlayable(...ISLAND_IDS);
    let save = withObjective(freshSave(), "first-sprout", { status: "passed" });
    save = withConcept(save, "B2.3.4", { credits: 3, mastered: true });
    const store = fakeSaveStore(snapshotOf(save));
    setTestKit(kitWithStore(store));
    render(<MapPage />);
    const [home, market] = islandLinks();
    expect(home).toHaveAccessibleName("Home Farm, Next, 2 of 12 concepts done, suggested next");
    expect(home.querySelector('svg[data-progress="2/12"]')).not.toBeNull();
    const homeMastered = islandConceptCodes("home-farm").reduce((next, code) => withConcept(next, code, { mastered: true }), save);
    act(() => store.set(snapshotOf(homeMastered)));
    expect(home).toHaveAccessibleName("Home Farm, 12 of 12 concepts done");
    expect(market).toHaveAccessibleName("Market Town, Next, 0 of 5 concepts done, suggested next");
  });

  it("shows a run the controller commits at once", async () => {
    setPlayable("home-farm");
    const kit = createFixtureKit({ delayMs: 0 });
    setTestKit(kit);
    render(<MapPage />);
    expect(islandLinks()[0]).toHaveAccessibleName("Home Farm, Next, 0 of 12 concepts done, suggested next");
    openChallenge(getObjective("first-sprout"));
    await act(async () => {
      await pageLoop(() => kit).run(getObjective("first-sprout"));
    });
    expect(islandLinks()[0]).toHaveAccessibleName("Home Farm, Next, 1 of 12 concepts done, suggested next");
  });

  it("claims no count and no Next while the save would not load, and the top bar offers a fresh start", () => {
    setPlayable("home-farm");
    const corrupt = { error: { code: "bad-checksum" as const, message: "the checksum does not match the save" }, backupKey: null };
    setTestKit(kitWithStore(fakeSaveStore(snapshotOf(null, { corrupt }))));
    render(<MapPage />);
    const home = islandLinks()[0];
    expect(home).toHaveAccessibleName("Home Farm");
    expect(home.querySelector('svg[data-progress="unknown"]')).not.toBeNull();
    const alert = within(screen.getByRole("banner")).getByRole("alert");
    expect(alert).toHaveTextContent(SAVE_COPY.corrupt);
    expect(within(alert).getByRole("button", { name: SAVE_COPY.startOver })).toBeVisible();
  });
});

describe("/map in development and previews, where an island with a game screen opens", () => {
  it.each([["development", undefined], ["a preview", "preview"]])("in %s all 9 islands are enterable and none is coming soon", (_where, env) => {
    if (env !== undefined) vi.stubEnv("VERCEL_ENV", env);
    render(<MapPage />);
    const links = islandLinks();
    expect(links.map((link) => link.getAttribute("href"))).toEqual(ISLAND_IDS.map((id) => `/island/${id}`));
    for (const link of links) expect(within(link).queryByText(MAP_COPY.comingSoonTag)).toBeNull();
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
    expect(links.filter((link) => link.getAttribute("aria-label")?.includes(`, ${MAP_COPY.nextTag},`))).toHaveLength(1);
    expect(links.filter((link) => link.getAttribute("aria-label")?.includes(`, ${MAP_COPY.hlTag},`)).map((link) => link.getAttribute("href"))).toEqual([
      "/island/hedge-maze",
      "/island/observatory",
    ]);
    expect(links[0].querySelector('svg[data-progress="0/12"]')).not.toBeNull();
  });

  it("never marks a coming-soon island Next, even when the progress suggests it", () => {
    vi.stubEnv("VERCEL_ENV", "production");
    const homeMastered = islandConceptCodes("home-farm").reduce((next, code) => withConcept(next, code, { mastered: true }), freshSave());
    setTestKit(kitWithStore(fakeSaveStore(snapshotOf(homeMastered))));
    render(<MapPage />);
    const [home, market] = islandLinks();
    expect(home).toHaveAttribute("href", "/island/home-farm");
    expect(market).toHaveAccessibleName("Market Town, Coming soon, 0 of 5 concepts done");
    expect(market).not.toHaveAttribute("href");
    expect(market.getAttribute("aria-label")).not.toContain(MAP_COPY.nextTag);
  });
});

describe("/map labels and highlight", () => {
  it("keeps labels hidden until the world view is measured, then places each in its box under its island picture", () => {
    render(<MapPage />);
    const items = islandLinks().map((link) => link.closest("li"));
    for (const item of items) expect(item?.className).toContain("invisible");
    act(() => FakeResizeObserver.of(worldView()).resize(1280, 640));
    const anchors = pictureAnchors({ width: 1280, height: 640 });
    items.forEach((item, index) => {
      const { left, top } = placeLabel(anchors[ISLAND_IDS[index]], { width: 1280, height: 640 }, { ...SIGN_BOX, top: 0 });
      expect(item?.className).not.toContain("invisible");
      expect(item).toHaveStyle({ left: `${left}px`, top: `${top}px`, width: `${SIGN_BOX.width}px`, height: `${SIGN_BOX.height}px` });
    });
  });

  it("glides the camera to a clicked open island, sinks the others, then opens its page; a second click goes at once", () => {
    vi.useFakeTimers();
    setPlayable(...ISLAND_IDS);
    render(<MapPage />);
    act(() => FakeResizeObserver.of(worldView()).resize(1280, 640));
    const links = islandLinks();
    fireEvent.click(links[2]);
    expect(router.push).not.toHaveBeenCalled();
    expect(document.querySelector('[data-island-art="clockwork-workshop"]')).toHaveAttribute("data-sunk", "false");
    expect(document.querySelector('[data-island-art="home-farm"]')).toHaveAttribute("data-sunk", "true");
    act(() => vi.advanceTimersByTime(GLIDE_MS));
    expect(router.push).toHaveBeenCalledExactlyOnceWith("/island/clockwork-workshop");
    router.push.mockReset();
    fireEvent.click(links[0]);
    fireEvent.click(links[0]);
    expect(router.push).toHaveBeenCalledExactlyOnceWith("/island/home-farm");
  });

  it("opens the page at once, with no glide, under reduced motion", () => {
    setPlayable(...ISLAND_IDS);
    setMotionOverride("reduce");
    render(<MapPage />);
    act(() => FakeResizeObserver.of(worldView()).resize(1280, 640));
    fireEvent.click(islandLinks()[0]);
    expect(router.push).toHaveBeenCalledExactlyOnceWith("/island/home-farm");
  });

  it("does not glide for a closed island", () => {
    render(<MapPage />);
    fireEvent.click(islandLinks()[3]);
    expect(router.push).not.toHaveBeenCalled();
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
