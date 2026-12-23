import { useEffect } from "react";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import IslandPage from "@/app/island/[id]/page";
import { applyRun } from "@/lib/game/progress";
import type { RunResponseV2 } from "@/lib/runner/contract";
import { detachPlayback } from "@/lib/stores/playback";
import { setMotionOverride } from "@/lib/stores/settings";
import { resetOwnCardsShown } from "@/lib/ui/explainCards";
import { resetHintLadders } from "@/lib/ui/kit/hintLadder";
import { stuckTiming } from "@/lib/ui/useStuck";
import { kitChallenges } from "@/lib/ui/kitChallenges";
import type { RunKit } from "@/lib/ui/run/runKit";
import { useRunKitGetter } from "@/lib/ui/run/runKitContext";
import { renderWithLiveKit } from "../lib/fixtureKitProvider";
import { resetShellState, stubShellGlobals } from "../lib/shellEnv";

vi.mock("next/font/local", () => ({ default: (options: { readonly variable?: string }) => ({ className: "nf", variable: options.variable ?? "v", style: { fontFamily: "x" } }) }));
vi.mock("@/lib/audio/bus", () => ({ getAudioBus: () => ({ playSfx: () => undefined, unlock: async () => "running" }) }));
vi.mock("@/components/screens/worldStage", () => import("../lib/worldStageMock"));
vi.mock("@/components/world/islands/registry", () => import("../lib/registryMock"));
vi.mock("@/lib/ui/run/kit", async (importOriginal) => (await import("../lib/kitMock")).kitModule(importOriginal));
vi.mock("@monaco-editor/react", () => ({ loader: { config: vi.fn(), init: vi.fn(() => new Promise(() => undefined)) } }));

const VALVE = (kitChallenges("home-farm").find((challenge) => challenge.id === "valve-check")) as ReturnType<typeof kitChallenges>[number];
/** The live kit is one per page load, so the 2nd test uses another challenge: its record has no wrong runs from the 1st. */
const OTHER = kitChallenges("home-farm").find((challenge) => challenge.id !== "valve-check" && challenge.hints.length > 0) as ReturnType<typeof kitChallenges>[number];
const page = async (id = "valve-check") => IslandPage({ params: Promise.resolve({ id: "home-farm" }), searchParams: Promise.resolve({ challenge: id }) });

const kitBox: { current: RunKit | null } = { current: null };
/** Hands the test the page's own live kit. */
function Probe(): null {
  const getKit = useRunKitGetter();
  useEffect(() => {
    kitBox.current = getKit();
  }, [getKit]);
  return null;
}
const render = async () => renderWithLiveKit(<><Probe />{await page()}</>);

/** One counted wrong run of Valve Check, put straight into the kit's save. */
function wrongRun(n: number): void {
  const kit = kitBox.current as RunKit & { readonly registry: Parameters<typeof applyRun>[1] };
  const response: RunResponseV2 = {
    v: 2, runId: "r".repeat(24), objectiveId: VALVE.id, status: "ok", diagnostics: [], run: null,
    verdict: { passed: false, checks: [{ id: "x", passed: false, message: "case 3 failed" }], seed: n, codeHash: n.toString(16).padStart(16, "0"), ops: { compares: 0, swaps: 0, probes: 0 }, cases: { passed: 20, total: 24 } },
    meta: { engineHash: "", elapsedMs: 5, frameBytes: 0 },
  };
  kit.saveStore.update((save) => applyRun(save, kit.registry, { mode: "run", objectiveId: VALVE.id, wrapper: "none", files: [{ name: "Strategy.java", content: `code${n}` }] }, response, Date.now(), 0).save);
}


let clock = 1_800_000_000_000;
const hint = (): HTMLElement => screen.getByRole("button", { name: "Hint" });
const noteOpen = (): boolean => hint().getAttribute("aria-expanded") === "true";
/** Moves the clock on and lets the page's own timer see it. */
async function later(seconds: number): Promise<void> {
  clock += seconds * 1000;
  await act(async () => new Promise((resolve) => setTimeout(resolve, 60)));
}

beforeEach(() => {
  stubShellGlobals();
  setMotionOverride("reduce");
  resetOwnCardsShown();
  resetHintLadders();
  window.localStorage.clear();
  clock = 1_800_000_000_000;
  stuckTiming.tickMs = 20;
  vi.spyOn(Date, "now").mockImplementation(() => clock);
});
afterEach(() => {
  stuckTiming.tickMs = 1000;
  vi.restoreAllMocks();
  detachPlayback();
  resetShellState();
  window.history.replaceState(null, "", "/");
});

describe("Bossy helps by himself in a challenge (owner pick 2026-12-23)", () => {
  it("opens the hint note after 2 wrong runs, the next hint after 2 quiet minutes, and Show me glows after the last", async () => {
    await render();
    fireEvent.click(await screen.findByRole("button", { name: "Got it" }));
    expect(noteOpen()).toBe(false);
    wrongRun(1);
    await later(0);
    expect(noteOpen()).toBe(false); // 1 wrong run is not enough
    wrongRun(2);
    await waitFor(() => expect(noteOpen()).toBe(true));
    expect(screen.getByText(`Hint 1 of ${VALVE.hints.length}`)).toBeTruthy();
    // It never takes the focus.
    expect(document.querySelector('[data-kit-part="hintNote"]')?.contains(document.activeElement)).toBe(false);
    // 119 quiet seconds: nothing more; 121: the next hint shows by itself.
    await later(119);
    expect(screen.queryByText(`Hint 2 of ${VALVE.hints.length}`)).toBeNull();
    await later(2);
    await waitFor(() => expect(screen.getByText(`Hint 2 of ${VALVE.hints.length}`)).toBeTruthy());
    expect(screen.queryByRole("button", { name: "Show me" })).toBeNull();
    for (let n = 3; n <= VALVE.hints.length; n++) await later(121);
    await waitFor(() => expect(screen.getByRole("button", { name: "Show me" }).getAttribute("data-attention")).toBe("true"));
  });

  it("writes the quiet way to the save: after the last hint, 2 quiet minutes open Show me with no wrong run, and the save keeps it", async () => {
    renderWithLiveKit(<><Probe />{await page(OTHER.id)}</>);
    await screen.findByRole("button", { name: "Hint" });
    // The challenge's own card opens once per page load; it is not what this test is about.
    const card = screen.queryByRole("button", { name: "Got it" });
    if (card !== null) fireEvent.click(card);
    const kit = kitBox.current as RunKit;
    for (let n = 0; n < OTHER.hints.length + 1; n++) await later(121);
    await waitFor(() => expect(screen.getByRole("button", { name: "Show me" }).getAttribute("data-attention")).toBe("true"));
    expect(kit.saveStore.getSnapshot().save?.progress.objectives[OTHER.id]).toMatchObject({ solutionUnlocked: true, notRightRuns: 0 });
  });
});
