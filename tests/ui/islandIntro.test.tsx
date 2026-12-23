import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { resetIslandIntros, useIslandIntro, useIslandIntroOpen } from "@/components/screens/kitIsland/IslandIntro";
import { catalogRegistry } from "@/lib/game/catalogRegistry";
import { BASICS_KEY } from "@/lib/ui/basics/progress";
import { HOME_FARM_AFTER_BASICS, INTRO_COPY, INTRO_SEEN_KEY, ISLAND_INTROS, hasIslandProgress, introSeen, introsSeen, markIntroSeen } from "@/lib/ui/islandIntro";

const HOME_FARM = ISLAND_INTROS["home-farm"] ?? [];

/** Stands in for the lesson screen, which draws the greeting on the clipboard (components/screens/explain/GreetingSheet.tsx): the same hook and the same Next, Start and Skip. */
function Greeting({ islandId, returning = false }: { readonly islandId: string; readonly returning?: boolean }) {
  const intro = useIslandIntro(islandId, returning);
  const [at, setAt] = useState(0);
  if (intro === null) return <p>no greeting</p>;
  const last = at === intro.lines.length - 1;
  return (
    <section aria-label={INTRO_COPY.speaker}>
      <p>{intro.lines[at]}</p>
      <button type="button" onClick={last ? intro.done : () => setAt(at + 1)}>{last ? INTRO_COPY.start : INTRO_COPY.next}</button>
      <button type="button" onClick={intro.done}>{INTRO_COPY.skip}</button>
    </section>
  );
}

beforeEach(() => {
  window.localStorage.clear();
  resetIslandIntros();
});

describe("the island intro (founder answer line 176)", () => {
  it("has Home Farm's four lines and 3 lines for each of the other 8 islands: 28 in all, the 24 approved ones pinned", () => {
    expect(HOME_FARM).toHaveLength(4);
    expect(HOME_FARM[0]).toBe("Hi, I'm Bossy! Welcome to Home Farm.");
    expect(Object.keys(ISLAND_INTROS).sort()).toEqual(["archive-tower", "clockwork-workshop", "harbor-warehouse", "hedge-maze", "home-farm", "market-town", "observatory", "signal-lighthouse", "windmill-works"]);
    const others = Object.entries(ISLAND_INTROS).filter(([id]) => id !== "home-farm");
    for (const [, lines] of others) expect(lines).toHaveLength(3);
    expect(others.flatMap(([, lines]) => lines)).toEqual([
      "Welcome to Market Town! Every stall sells something, and every price is a number.",
      "1 price is easy to keep. But 100 prices? I need them in a row, each in its own numbered slot.",
      "Here you teach me to keep many values, find the right one and sort them all. Ready? The stalls are waiting.",
      "Welcome to the Clockwork Workshop! Every machine in here is built from a plan.",
      "1 plan can make many machines. Each machine keeps its own numbers and knows its own jobs.",
      "In code, the plan is called a class. A machine built from it is called an object. Ready? Let's build a cart.",
      "Welcome to the Harbor Warehouse! Crates come in, crates go out, and the order matters.",
      "From a pile I can only take the top crate. In a line of boats, the first boat leaves first.",
      "Here you build places to keep things, so I find them fast. Ready? We start with a pile of crates.",
      "Welcome to the Archive Tower! Every harvest is written down here, so nothing gets lost.",
      "I could search the shelves all day. The right question in code finds the answer in a moment.",
      "Here you read files and ask tables questions with SQL, a language made for data. Ready? Let's open the books.",
      "Welcome to the Signal Lighthouse! The lamp talks to ships, and it knows only 2 signs: on and off.",
      "A computer works the same way. Inside, every number, letter and picture is made of 1 and 0.",
      "Here you look inside the machine that runs your code. Ready? First we write a number with only 1 and 0.",
      "Welcome to Windmill Works! The mill never stops, and many jobs want it at the same time.",
      "Someone has to decide who goes first and what fits where. And someone has to guard the gate.",
      "Here you learn how a computer does all of that. Ready? First we make the sacks smaller.",
      "Welcome to the Hedge Maze! There are many paths, and only a few lead out.",
      "Messages have the same problem: they cross many computers before they arrive.",
      "Here a method learns to call itself, and messages learn to find their way. Ready? Follow the lanterns.",
      "Welcome to the Observatory! From up here I try to see the next harvest before it grows.",
      "I am bad at guessing. But with numbers from past seasons, a computer can learn to predict.",
      "That is called machine learning. Ready? First we clean the numbers, because wrong numbers teach wrong things.",
    ]);
  });

  it("after a finished tutorial Home Farm greets with the 2 short lines", () => {
    window.localStorage.setItem(BASICS_KEY, JSON.stringify({ v: 1, status: "done", step: 14, done: [], carry: null }));
    render(<Greeting islandId="home-farm" />);
    expect(HOME_FARM_AFTER_BASICS).toHaveLength(2);
    expect(screen.getByText(HOME_FARM_AFTER_BASICS[0])).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: INTRO_COPY.next }));
    expect(screen.getByText(HOME_FARM_AFTER_BASICS[1])).toBeInTheDocument();
    expect(screen.getByRole("button", { name: INTRO_COPY.start })).toBeInTheDocument();
  });

  it("greets a first visit line by line: Next, Next, Next, Start, then is gone and stays seen", () => {
    const { unmount } = render(<Greeting islandId="home-farm" />);
    expect(screen.getByRole("region", { name: INTRO_COPY.speaker })).toBeInTheDocument();
    for (const line of HOME_FARM.slice(0, -1)) {
      expect(screen.getByText(line)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: INTRO_COPY.skip })).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: INTRO_COPY.next }));
    }
    expect(screen.getByText(HOME_FARM[HOME_FARM.length - 1])).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: INTRO_COPY.start }));
    expect(screen.queryByRole("region")).toBeNull();
    expect(introSeen("home-farm")).toBe(true);
    unmount();
    render(<Greeting islandId="home-farm" />);
    expect(screen.queryByRole("region")).toBeNull();
  });

  it("skips from any screen, and shows nothing on an island without words", () => {
    render(<Greeting islandId="home-farm" />);
    fireEvent.click(screen.getByRole("button", { name: INTRO_COPY.next }));
    fireEvent.click(screen.getByRole("button", { name: INTRO_COPY.skip }));
    expect(screen.queryByRole("region")).toBeNull();
    expect(introSeen("home-farm")).toBe(true);
    render(<Greeting islandId="an-island-without-words" />);
    expect(screen.queryByRole("region")).toBeNull();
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
    render(<Greeting islandId="home-farm" returning />);
    expect(screen.queryByRole("region")).toBeNull();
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
