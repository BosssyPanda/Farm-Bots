import { act, fireEvent, renderHook, screen, waitFor, within } from "@testing-library/react";
import { renderWithKit as render } from "../lib/fixtureKitProvider";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DevIslandPage from "@/app/dev/island/[id]/page";
import { KIT_COPY } from "@/components/screens/kit/copy";
import { KIT_ISLAND_COPY } from "@/components/screens/kitIsland/copy";
import { RESULTS_DELAY_MS, useResultsDelay } from "@/components/screens/kitIsland/useResultsDelay";
import { detachPlayback, usePlaybackStore } from "@/lib/stores/playback";
import { markRunShown } from "@/lib/stores/runShown";
import { selectSessionPhase, useSessionStore } from "@/lib/stores/session";
import { setMotionOverride } from "@/lib/stores/settings";
import { getObjective } from "@/lib/ui/content";
import { pageLoop } from "@/lib/ui/loop";
import { getFixtureKit } from "@/lib/ui/run/kit";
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
/** Monaco never downloads here: the clipboard keeps its static code. */
vi.mock("@monaco-editor/react", () => ({ loader: { config: vi.fn(), init: vi.fn(() => new Promise(() => undefined)) } }));

const JUST_BEFORE_MS = 2790;
/** Longer than the level sign needs to fill its bar and bounce (useXpDisplay). */
const SIGN_SETTLES_MS = 2000;
const props = { params: Promise.resolve({ id: "home-farm" }), searchParams: Promise.resolve({}) };
const phase = () => selectSessionPhase(useSessionStore.getState());
const clipboard = () => screen.getByRole("complementary", { name: "Strategy.java" });
const resultsCard = () => screen.getByRole("dialog", { name: KIT_COPY.resultsTitle, hidden: true });

/** The Run plank's button (its name turns to "Running…" while busy; "Run again" lives on the card). */
function plankButton(): HTMLElement {
  const slot = document.querySelector<HTMLElement>('[data-kit-part="run"]');
  if (slot === null) throw new Error("the Run plank is not on the page");
  return within(slot).getByRole("button");
}

/** The level sign's name (level and XP) and the coins sign's words. */
function signs(): readonly (string | null)[] {
  const level = document.querySelector('[data-kit-part="level"]');
  const coins = document.querySelector('[data-kit-part="coins"]');
  if (level === null || coins === null) throw new Error("the signs are not on the page");
  return [level.getAttribute("aria-label"), coins.textContent];
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  detachPlayback();
  resetShellState();
});

describe("useResultsDelay: the card opens 2.8 s after a pass enters the result", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it("stays closed at 2.79 s and opens at 2.8 s", () => {
    const passed = {};
    const { result } = renderHook(({ run }) => useResultsDelay(run, false), { initialProps: { run: passed as object | null } });
    expect(result.current).toBe(false);
    act(() => vi.advanceTimersByTime(JUST_BEFORE_MS));
    expect(result.current).toBe(false);
    act(() => vi.advanceTimersByTime(RESULTS_DELAY_MS - JUST_BEFORE_MS));
    expect(result.current).toBe(true);
  });

  it("opens at once under reduced motion, and stays open if motion goes back to full", () => {
    const passed = {};
    const { result, rerender } = renderHook(({ reduced }) => useResultsDelay(passed, reduced), { initialProps: { reduced: true } });
    expect(result.current).toBe(true);
    rerender({ reduced: false });
    expect(result.current).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("stays closed without a pass", () => {
    const { result } = renderHook(() => useResultsDelay(null, false));
    act(() => vi.advanceTimersByTime(RESULTS_DELAY_MS * 2));
    expect(result.current).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("cancels the delay when a new run (or Close) ends the result, and times the next pass from its own start", () => {
    const first = {};
    const next = {};
    const { result, rerender } = renderHook(({ run }) => useResultsDelay(run, false), { initialProps: { run: first as object | null } });
    act(() => vi.advanceTimersByTime(JUST_BEFORE_MS));
    rerender({ run: null });
    expect(vi.getTimerCount()).toBe(0);
    act(() => vi.advanceTimersByTime(RESULTS_DELAY_MS));
    expect(result.current).toBe(false);
    rerender({ run: next });
    act(() => vi.advanceTimersByTime(JUST_BEFORE_MS));
    expect(result.current).toBe(false);
    act(() => vi.advanceTimersByTime(RESULTS_DELAY_MS - JUST_BEFORE_MS));
    expect(result.current).toBe(true);
  });

  it("leaves no timer behind when the page unmounts during the delay", () => {
    const { unmount } = renderHook(() => useResultsDelay({}, false));
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});

/** The replay clock plays to the last of five frames and stops there by itself. */
function endReplay(): void {
  act(() => {
    usePlaybackStore.setState({ playing: true, cause: "clock", frameIndex: 3, frameCount: 5 });
    usePlaybackStore.setState({ playing: false, cause: "clock", frameIndex: 4, frameCount: 5 });
    // The island host says the stage has shown the run (lib/stores/runShown.ts).
    markRunShown(usePlaybackStore.getState().target);
  });
}

/** Runs the objective on the FIXTURE kit and waits for its replay, on real timers; then fakes setTimeout. */
async function runToReplay(): Promise<void> {
  const run = plankButton();
  await waitFor(() => expect(run).toHaveAttribute("aria-disabled", "false"));
  fireEvent.click(run);
  await waitFor(() => expect(phase()).toBe("playing"));
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
}

describe("the island kit screen holds the results card while a pass celebrates", () => {
  beforeEach(() => {
    stubShellGlobals();
  });

  it("keeps the card closed and takes no press for 2.8 s after the result, so Run cannot restart, then opens it", async () => {
    setMotionOverride("full");
    render(await DevIslandPage(props));
    await runToReplay();
    endReplay();
    expect(phase()).toBe("result");
    expect(within(clipboard()).getByRole("status")).toHaveTextContent(KIT_ISLAND_COPY.statusPassed);
    expect(resultsCard()).toHaveAttribute("inert");
    expect(plankButton()).toHaveAttribute("aria-disabled", "true");
    // The last move is done, so the plank no longer says Running (design.md change 7).
    expect(plankButton()).toHaveAttribute("data-state", "idle");
    expect(plankButton()).toHaveTextContent(KIT_COPY.run);
    fireEvent.click(plankButton());
    fireEvent.keyDown(document.body, { key: "Enter", metaKey: true });
    fireEvent.keyDown(document.body, { key: "Enter", ctrlKey: true });
    expect(phase()).toBe("result");
    act(() => vi.advanceTimersByTime(JUST_BEFORE_MS));
    expect(resultsCard()).toHaveAttribute("inert");
    act(() => vi.advanceTimersByTime(RESULTS_DELAY_MS - JUST_BEFORE_MS));
    expect(resultsCard()).not.toHaveAttribute("inert");
    expect(within(resultsCard()).getByText(KIT_ISLAND_COPY.linesOfCode)).toBeInTheDocument();
  });

  it("keeps the level, the XP and the coins on the signs until the island has shown the run", async () => {
    setMotionOverride("full");
    render(await DevIslandPage(props));
    await waitFor(() => expect(plankButton()).toHaveAttribute("aria-disabled", "false"));
    const before = signs();
    await runToReplay();
    expect(getFixtureKit().saveStore.getSnapshot().save?.progress.objectives["first-sprout"]?.status).toBe("passed");
    act(() => vi.advanceTimersByTime(SIGN_SETTLES_MS));
    expect(signs()).toEqual(before);
    endReplay();
    act(() => vi.advanceTimersByTime(SIGN_SETTLES_MS));
    expect(signs()).not.toEqual(before);
  });

  it("opens the card at once under reduced motion", async () => {
    setMotionOverride("reduce");
    render(await DevIslandPage(props));
    await runToReplay();
    endReplay();
    expect(resultsCard()).not.toHaveAttribute("inert");
  });

  it("leaves a run that does not pass as it was: the note at the replay's end, no card, Run ready at once", async () => {
    setMotionOverride("full");
    getFixtureKit().setOutcome("fail");
    render(await DevIslandPage(props));
    await runToReplay();
    endReplay();
    expect(phase()).toBe("result");
    expect(within(clipboard()).getByRole("status")).toHaveTextContent(KIT_COPY.notYet);
    expect(plankButton()).toHaveAttribute("aria-disabled", "false");
    act(() => vi.advanceTimersByTime(RESULTS_DELAY_MS));
    expect(resultsCard()).toHaveAttribute("inert");
  });

  it("cancels the delay when a new run starts during it, and times the next pass from its own start", async () => {
    setMotionOverride("full");
    render(await DevIslandPage(props));
    await runToReplay();
    endReplay();
    act(() => vi.advanceTimersByTime(JUST_BEFORE_MS));
    // The new run ends the result while the delay runs (the hook's own tests show its timer is cleared). The
    // FIXTURE reply waits on a timer and loads its envelope, so the run goes on real timers, faked again after.
    vi.useRealTimers();
    act(() => {
      void pageLoop(getFixtureKit).run(getObjective("first-sprout"));
    });
    expect(phase()).toBe("submitting");
    await waitFor(() => expect(phase()).toBe("playing"));
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    act(() => vi.advanceTimersByTime(RESULTS_DELAY_MS));
    expect(resultsCard()).toHaveAttribute("inert");
    endReplay();
    act(() => vi.advanceTimersByTime(JUST_BEFORE_MS));
    expect(resultsCard()).toHaveAttribute("inert");
    act(() => vi.advanceTimersByTime(RESULTS_DELAY_MS - JUST_BEFORE_MS));
    expect(resultsCard()).not.toHaveAttribute("inert");
  });
});
