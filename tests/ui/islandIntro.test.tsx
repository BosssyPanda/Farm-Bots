import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { IslandIntro, resetIslandIntros, useIslandIntroOpen } from "@/components/screens/kitIsland/IslandIntro";
import { catalogRegistry } from "@/lib/game/catalogRegistry";
import { INTRO_COPY, INTRO_SEEN_KEY, ISLAND_INTROS, hasIslandProgress, introSeen, introsSeen, markIntroSeen } from "@/lib/ui/islandIntro";

const HOME_FARM = ISLAND_INTROS["home-farm"] ?? [];

beforeEach(() => {
  window.localStorage.clear();
  resetIslandIntros();
});

describe("the island intro (founder answer line 176)", () => {
  it("has Home Farm's four lines and no other island's yet", () => {
    expect(HOME_FARM).toHaveLength(4);
    expect(HOME_FARM[0]).toBe("Hi, I'm Bossy! Welcome to Home Farm.");
    expect(Object.keys(ISLAND_INTROS)).toEqual(["home-farm"]);
  });

  it("greets a first visit line by line: Next, Next, Next, Start, then is gone and stays seen", () => {
    const { unmount } = render(<IslandIntro islandId="home-farm" />);
    expect(screen.getByRole("dialog", { name: INTRO_COPY.speaker })).toBeInTheDocument();
    for (const line of HOME_FARM.slice(0, -1)) {
      expect(screen.getByText(line)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: INTRO_COPY.skip })).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: INTRO_COPY.next }));
    }
    expect(screen.getByText(HOME_FARM[HOME_FARM.length - 1])).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: INTRO_COPY.start }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(introSeen("home-farm")).toBe(true);
    unmount();
    render(<IslandIntro islandId="home-farm" />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("skips from any screen, and shows nothing on an island without words", () => {
    render(<IslandIntro islandId="home-farm" />);
    fireEvent.click(screen.getByRole("button", { name: INTRO_COPY.next }));
    fireEvent.click(screen.getByRole("button", { name: INTRO_COPY.skip }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(introSeen("home-farm")).toBe(true);
    render(<IslandIntro islandId="market-town" />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("keeps seen per island and reads unreadable storage as none", () => {
    markIntroSeen("home-farm");
    markIntroSeen("home-farm");
    markIntroSeen("market-town");
    expect(introsSeen()).toEqual(["home-farm", "market-town"]);
    window.localStorage.setItem(INTRO_SEEN_KEY, "{not json");
    expect(introsSeen()).toEqual([]);
  });
});

describe("an island the player has been on before (founder answer line 178)", () => {
  it("shows no intro to a returning player or while the save is not read yet", () => {
    render(<IslandIntro islandId="home-farm" returning />);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(introSeen("home-farm")).toBe(false);
  });

  it("counts a Home Farm challenge or lesson step record as progress, and nothing elsewhere", () => {
    const registry = catalogRegistry;
    const empty = { steps: { records: {} }, progress: { objectives: {} } };
    expect(hasIslandProgress({ save: empty, registry }, "home-farm")).toBe(false);
    expect(hasIslandProgress({ save: { ...empty, progress: { objectives: { "first-sprout": {} } } }, registry }, "home-farm")).toBe(true);
    expect(hasIslandProgress({ save: { ...empty, steps: { records: { "B2.3.1/watch": {} } } }, registry }, "home-farm")).toBe(true);
    expect(hasIslandProgress({ save: { ...empty, progress: { objectives: { "first-sprout": {} } } }, registry }, "market-town")).toBe(false);
  });
});

describe("the lesson waits for the intro (founder answer line 180)", () => {
  function Probe({ returning = false }: { readonly returning?: boolean }) {
    return <p>{useIslandIntroOpen("home-farm", returning) ? "intro" : "lesson"}</p>;
  }

  it("reports the intro open for a new player, and closed once seen or for a returning player", () => {
    const { unmount } = render(<Probe />);
    expect(screen.getByText("intro")).toBeInTheDocument();
    unmount();
    render(<Probe returning />);
    expect(screen.getByText("lesson")).toBeInTheDocument();
    markIntroSeen("home-farm");
    resetIslandIntros();
    render(<Probe />);
    expect(screen.getAllByText("lesson")).toHaveLength(2);
  });
});
