import { markOwnCardShown } from "@/lib/ui/explainCards";
import { act, fireEvent, renderHook, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { renderWithKit, renderWithLiveKit } from "../lib/fixtureKitProvider";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DevIslandPage from "@/app/dev/island/[id]/page";
import IslandPage from "@/app/island/[id]/page";
import { KIT_COPY, goalName } from "@/components/screens/kit/copy";
import { KIT_ISLAND_COPY } from "@/components/screens/kitIsland/copy";
import { challengeAfter, useOpenChallenge } from "@/components/screens/kitIsland/useOpenChallenge";
import { detachPlayback, usePlaybackStore } from "@/lib/stores/playback";
import { markRunShown } from "@/lib/stores/runShown";
import { clearRun, openChallenge, selectSessionPhase, setEditorFile, transitionSession, useSessionStore } from "@/lib/stores/session";
import { setMotionOverride } from "@/lib/stores/settings";
import { challengeIn, type KitChallenge } from "@/lib/ui/kit/challenge";
import { fixtureChallenges } from "@/lib/ui/kit/fixtureChallenges";
import { kitChallenges } from "@/lib/ui/kitChallenges";
import { RunKitContext } from "@/lib/ui/run/runKitContext";
import { fakeSaveStore, freshSave, kitWithStore, snapshotOf } from "../lib/runFixtures";
import { resetShellState, stubShellGlobals } from "../lib/shellEnv";

vi.mock("next/font/local", () => {
  const slugs: Readonly<Record<string, string>> = {
    "--font-display": "pixelify-sans",
    "--font-mono": "jetbrains-mono",
    "--font-fraunces": "fraunces",
    "--font-instrument-sans": "instrument-sans",
    "--font-fredoka": "fredoka",
  };
  return {
    default: (options: { readonly variable?: string }) => {
      const slug = slugs[options.variable ?? ""] ?? "font";
      return { className: `nf-${slug}`, variable: `nf-var-${slug}`, style: { fontFamily: slug } };
    },
  };
});
vi.mock("@/lib/audio/bus", () => ({ getAudioBus: () => ({ playSfx: () => undefined, unlock: async () => "running" }) }));
vi.mock("@/components/screens/worldStage", () => import("../lib/worldStageMock"));
vi.mock("@/components/world/islands/registry", () => import("../lib/registryMock"));
vi.mock("@/lib/ui/run/kit", async (importOriginal) => (await import("../lib/kitMock")).kitModule(importOriginal));
/** After the first pass Bossy flies in with a sign and the kit steps aside (tests/ui/flyInGate.test.tsx); here only the hand-over counts. */
vi.mock("@/components/screens/kitIsland/FlyInGate", () => ({ FlyInGate: () => null }));
/** Monaco never downloads here: the clipboard keeps its static code and the textarea over it. */
vi.mock("@monaco-editor/react", () => ({ loader: { config: vi.fn(), init: vi.fn(() => new Promise(() => undefined)) } }));

const NEXT = KIT_ISLAND_COPY.nextChallenge;
const DEV = fixtureChallenges("home-farm");
const HOME = kitChallenges("home-farm");
const NO_REPLAY = { run: null, islandId: null, key: "none", autoplay: false };
const page = (query: Record<string, string>) => ({ params: Promise.resolve({ id: "home-farm" }), searchParams: Promise.resolve(query) });
const phase = () => selectSessionPhase(useSessionStore.getState());
const clipboard = () => screen.getByRole("complementary", { name: "Strategy.java" });
const resultsCard = () => screen.getByRole("dialog", { name: KIT_COPY.resultsTitle, hidden: true });
const goalSign = (challenge: KitChallenge) => screen.getByRole("group", { name: goalName(challenge.goal) });

function editableStarter(challenge: KitChallenge): string {
  const file = challenge.starter.find((candidate) => !candidate.readOnly);
  if (file === undefined) throw new Error(`challenge "${challenge.id}" has no editable file`);
  return file.content;
}

function plankButton(): HTMLElement {
  const slot = document.querySelector<HTMLElement>('[data-kit-part="run"]');
  if (slot === null) throw new Error("the Run plank is not on the page");
  return within(slot).getByRole("button");
}

/** Runs the open challenge on the FIXTURE kit (a pass), plays its replay to the end; the card opens at once under Reduce. */
async function passOnFixtureKit(): Promise<void> {
  const run = plankButton();
  await waitFor(() => expect(run).toHaveAttribute("aria-disabled", "false"));
  fireEvent.click(run);
  await waitFor(() => expect(phase()).toBe("playing"));
  act(() => {
    usePlaybackStore.setState({ playing: true, cause: "clock", frameIndex: 3, frameCount: 5 });
    usePlaybackStore.setState({ playing: false, cause: "clock", frameIndex: 4, frameCount: 5 });
    markRunShown(usePlaybackStore.getState().target);
  });
  expect(phase()).toBe("result");
  expect(resultsCard()).not.toHaveAttribute("inert");
}

beforeEach(() => {
  stubShellGlobals();
  setMotionOverride("reduce");
});

afterEach(() => {
  vi.restoreAllMocks();
  detachPlayback();
  resetShellState();
  window.history.replaceState(null, "", "/");
});

describe("Next challenge opens the island's next challenge in place", () => {
  it("shows the next goal and starter, names it in the address bar, clears the run, focuses the goal sign, remounts nothing", async () => {
    const next = challengeIn(DEV, "store-the-reading");
    // Its own "New code" card would open by itself and take the focus; tests/ui/kitIsland/beginnerHelp.test.tsx covers that.
    markOwnCardShown(next.id);
    renderWithKit(await DevIslandPage(page({})));
    const screenRoot = document.querySelector('[data-kit-island="home-farm"]');
    await passOnFixtureKit();
    expect(useSessionStore.getState().stageReplay.key).not.toBe("none");
    fireEvent.click(within(resultsCard()).getByRole("button", { name: NEXT }));
    expect(goalSign(next)).toHaveFocus();
    expect(goalSign(next)).toHaveTextContent(next.goal);
    expect(within(clipboard()).getByRole("textbox")).toHaveValue(editableStarter(next));
    expect(window.location.search).toBe("?challenge=store-the-reading");
    expect(useSessionStore.getState().stageReplay).toEqual(NO_REPLAY);
    expect(useSessionStore.getState().lastRun).toBeNull();
    expect(phase()).toBe("editing");
    expect(within(clipboard()).getByRole("status")).toHaveTextContent(KIT_ISLAND_COPY.statusReady);
    expect(resultsCard()).toHaveAttribute("inert");
    expect(document.querySelector('[data-kit-island="home-farm"]')).toBe(screenRoot);
  });

  it("a passed challenge keeps a way on beside Run once its results are closed (owner pick 2026-12-24)", async () => {
    const next = challengeIn(DEV, "store-the-reading");
    markOwnCardShown(next.id);
    renderWithKit(await DevIslandPage(page({})));
    const beside = (): HTMLElement | null => document.querySelector('[data-kit-part="nextPlank"]');
    expect(beside()).toBeNull();
    await passOnFixtureKit();
    // The results paper has the button itself.
    expect(beside()).toBeNull();
    fireEvent.click(within(resultsCard()).getByRole("button", { name: KIT_COPY.close }));
    expect(beside()).toHaveTextContent(NEXT);
    fireEvent.click(beside()!);
    expect(goalSign(next)).toHaveFocus();
    expect(window.location.search).toBe("?challenge=store-the-reading");
    // The next one is not passed yet: no way past it.
    expect(beside()).toBeNull();
  });

  it("shows this session's edits when the player was on the next challenge before", async () => {
    const next = challengeIn(DEV, "store-the-reading");
    const edited = `${editableStarter(next)}// mine\n`;
    openChallenge(next);
    setEditorFile(next.id, "Strategy.java", edited);
    renderWithKit(await DevIslandPage(page({})));
    await passOnFixtureKit();
    fireEvent.click(within(resultsCard()).getByRole("button", { name: NEXT }));
    expect(within(clipboard()).getByRole("textbox")).toHaveValue(edited);
  });

  it("has no Next on the island's last challenge: test-the-packer's sheet keeps Run again as its main plank", async () => {
    renderWithLiveKit(await IslandPage(page({ challenge: "test-the-packer" })));
    expect(within(resultsCard()).queryByRole("button", { name: NEXT, hidden: true })).toBeNull();
    const buttons = within(resultsCard()).getAllByRole("button", { hidden: true });
    expect(buttons.map((button) => button.textContent)).toEqual([KIT_COPY.runAgain, KIT_COPY.close]);
  });

  it("says Next lesson when the next challenge's lesson opens first, as it does for a new player", async () => {
    renderWithLiveKit(await IslandPage(page({ challenge: "follow-the-chart" })));
    expect(within(resultsCard()).getByRole("button", { name: KIT_ISLAND_COPY.nextLesson, hidden: true })).toBeInTheDocument();
    expect(within(resultsCard()).queryByRole("button", { name: NEXT, hidden: true })).toBeNull();
  });

  it("names the goal sign after its goal and lets only a script focus it (out of the tab order)", async () => {
    renderWithLiveKit(await IslandPage(page({ challenge: "first-sprout" })));
    const sign = goalSign(challengeIn(HOME, "first-sprout"));
    expect(sign).toHaveAttribute("tabindex", "-1");
  });
});

describe("useOpenChallenge: the next challenge and opening one in place", () => {
  function Wrapper({ children }: { readonly children: ReactNode }) {
    const kit = kitWithStore(fakeSaveStore(snapshotOf(freshSave())));
    return <RunKitContext.Provider value={() => kit}>{children}</RunKitContext.Provider>;
  }

  it("gives the challenge after the open one, and none after the last", () => {
    expect(challengeAfter(HOME, "first-sprout")?.id).toBe("store-the-reading");
    expect(challengeAfter(HOME, "follow-the-chart")?.id).toBe("test-the-packer");
    expect(challengeAfter(HOME, "test-the-packer")).toBeNull();
    expect(() => challengeAfter(HOME, "not-a-challenge")).toThrow(RangeError);
  });

  it("opens a challenge in place and points the address bar at it", () => {
    const replace = vi.spyOn(window.history, "replaceState");
    const { result } = renderHook(() => useOpenChallenge(HOME, "first-sprout"), { wrapper: Wrapper });
    expect(result.current.next?.id).toBe("store-the-reading");
    act(() => result.current.open("store-the-reading"));
    expect(result.current.challenge.id).toBe("store-the-reading");
    expect(result.current.next?.id).toBe("split-the-harvest");
    expect(replace).toHaveBeenLastCalledWith(null, "", expect.stringMatching(/\?challenge=store-the-reading$/));
    expect(() => result.current.open("not-a-challenge")).toThrow(RangeError);
  });
});

describe("clearRun: leaving a finished run", () => {
  it("sets the stage key back to none and drops the last reply", () => {
    useSessionStore.setState({ stageReplay: { run: null, islandId: "home-farm", key: "reply-9", autoplay: false } });
    clearRun();
    expect(useSessionStore.getState().stageReplay).toEqual(NO_REPLAY);
    expect(useSessionStore.getState().lastRun).toBeNull();
  });

  it("refuses while a run is in flight", () => {
    transitionSession("submitting");
    expect(() => clearRun()).toThrow(/in flight/);
  });
});
