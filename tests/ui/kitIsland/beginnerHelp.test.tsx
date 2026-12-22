import { useEffect } from "react";
import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import IslandPage from "@/app/island/[id]/page";
import { applyRun } from "@/lib/game/progress";
import type { RunResponseV2 } from "@/lib/runner/contract";
import { detachPlayback } from "@/lib/stores/playback";
import { setMotionOverride } from "@/lib/stores/settings";
import { resetOwnCardsShown } from "@/lib/ui/explainCards";
import { openNextHint, resetHintLadders } from "@/lib/ui/kit/hintLadder";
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
const page = async () => IslandPage({ params: Promise.resolve({ id: "home-farm" }), searchParams: Promise.resolve({ challenge: "valve-check" }) });
const SHOW_ME = "Show me";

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

beforeEach(() => {
  stubShellGlobals();
  setMotionOverride("reduce");
  resetOwnCardsShown();
  resetHintLadders();
});
afterEach(() => {
  detachPlayback();
  resetShellState();
  window.history.replaceState(null, "", "/");
});

describe("a beginner's help in a challenge (founder 2026-12-22)", () => {
  it("opens the challenge's own New code card by itself, once; Got it closes it and it does not open again", async () => {
    const { rerender } = await render();
    expect(await screen.findByRole("tab", { name: "New code" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("17 % 5 is 2. % gives what is left over after dividing.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Got it" }));
    expect(screen.queryByRole("tab", { name: "New code" })).toBeNull();
    rerender(<><Probe />{await page()}</>);
    expect(screen.queryByRole("tab", { name: "New code" })).toBeNull();
  });

  it("offers Show me only after the last hint and 2 wrong runs; it writes the answer and makes the next pass assisted", async () => {
    await render();
    fireEvent.click(await screen.findByRole("button", { name: "Got it" }));
    const kit = kitBox.current as RunKit;
    const asked = (): HTMLElement | null => screen.queryByRole("button", { name: SHOW_ME });
    wrongRun(1);
    wrongRun(2);
    await act(async () => undefined);
    expect(asked()).toBeNull(); // 2 wrong runs, but only the first hint is open
    for (let n = 1; n < VALVE.hints.length; n++) act(() => openNextHint(VALVE.id, VALVE.hints.length));
    expect(asked()).not.toBeNull();
    expect(screen.getAllByText("The Show me button is open now: it writes the answer into your code. Then press Run.")).toHaveLength(2);
    fireEvent.click(asked() as HTMLElement);
    expect(within(document.body).getAllByRole("textbox").some((box) => (box as HTMLTextAreaElement).value.includes("return tick % 5;"))).toBe(true);
    expect(kit.saveStore.getSnapshot().save?.progress.objectives[VALVE.id]?.assistNext).toBe(true);
  });
});
