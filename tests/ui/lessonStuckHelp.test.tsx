// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LessonStepScreen } from "@/components/screens/lesson/LessonStepScreen";
import { islandLessons } from "@/lib/ui/islandLessons";
import type { Lesson } from "@/lib/ui/lessonSteps";
import { createFixtureKit, type FixtureKit } from "@/lib/ui/run/kit";
import { stuckTiming } from "@/lib/ui/useStuck";
import { resetSameRuns } from "@/lib/ui/sameRuns";
import { setMotionOverride } from "@/lib/stores/settings";
import { renderWithKit as render } from "./lib/fixtureKitProvider";
import { setTestKit } from "./lib/kitMock";
import { resetShellState, stubShellGlobals } from "./lib/shellEnv";

vi.mock("next/font/local", () => ({ default: (options: { readonly variable?: string }) => ({ className: "nf", variable: options.variable ?? "v", style: { fontFamily: "x" } }) }));
vi.mock("@/lib/audio/bus", () => ({ getAudioBus: () => ({ playSfx: () => undefined, unlock: async () => "running" }) }));
vi.mock("@/components/world/islands/registry", () => import("./lib/registryMock"));
vi.mock("@/lib/ui/run/kit", async (importOriginal) => (await import("./lib/kitMock")).kitModule(importOriginal));
vi.mock("@monaco-editor/react", () => ({ loader: { config: vi.fn(), init: vi.fn(() => new Promise(() => undefined)) } }));

const HOME_FARM = await islandLessons("home-farm");
const lessonOf = (concept: string): Lesson => HOME_FARM[concept] as Lesson;
const TWEAK = "B1.1.1/tweak";
const FIX = "B2.3.3/fix";

let kit: FixtureKit;
let clock = 1_800_000_000_000;

function show(stepId: string) {
  return render(<LessonStepScreen island={{ id: "home-farm", name: "Home Farm", order: 1 }} lesson={lessonOf(stepId.split("/")[0]!)} stepParam={stepId} onChallenge={() => undefined} challengeTitle="First Sprout" />);
}
const plank = () => document.querySelector<HTMLElement>('[data-kit-part="run"] button') as HTMLElement;
const settle = () => waitFor(() => expect(plank().getAttribute("data-state")).toBe("idle"));
const hint = (): HTMLElement => screen.getByRole("button", { name: "Hint" });
const noteOpen = (): boolean => hint().getAttribute("aria-expanded") === "true";
const tweakInput = () => screen.getByRole("textbox", { name: "Strategy.java code" }) as HTMLInputElement;
/** Moves the clock on and lets the page's own timer see it. */
async function later(seconds: number): Promise<void> {
  clock += seconds * 1000;
  await act(async () => new Promise((resolve) => setTimeout(resolve, 60)));
}

beforeEach(() => {
  stubShellGlobals();
  setMotionOverride("reduce");
  kit = createFixtureKit({ delayMs: 0 });
  setTestKit(kit);
  clock = 1_800_000_000_000;
  resetSameRuns();
  stuckTiming.tickMs = 20;
  vi.spyOn(Date, "now").mockImplementation(() => clock);
});
afterEach(() => {
  stuckTiming.tickMs = 1000;
  vi.restoreAllMocks();
  resetShellState();
});

describe("Bossy helps by himself in a lesson step (owner pick 2026-12-23)", () => {
  it("opens the hint note after the 2nd wrong run of a Tweak, with no click, and Show me glows", async () => {
    kit.setOutcome("fail");
    await act(async () => void show(TWEAK));
    for (const value of ["*", "/"]) {
      fireEvent.change(tweakInput(), { target: { value } });
      fireEvent.click(plank());
      await settle();
    }
    await waitFor(() => expect(noteOpen()).toBe(true));
    expect(screen.getByText("Hint 1 of 1")).toBeTruthy();
    expect(document.querySelector('[data-kit-part="hintNote"]')?.contains(document.activeElement)).toBe(false);
    expect(screen.getByRole("button", { name: "Show me" }).getAttribute("data-attention")).toBe("true");
  });

  it("a wrong run, then Run again with the same code, opens hint 1 (the press counts for the stuck rule only)", async () => {
    kit.setOutcome("fail");
    await act(async () => void show(TWEAK));
    fireEvent.change(tweakInput(), { target: { value: "*" } });
    fireEvent.click(plank());
    await settle();
    expect(screen.queryByRole("button", { name: "Hint" })).toBeNull();
    const before = kit.saveStore.getSnapshot().save;
    const submit = vi.spyOn(kit.controller, "submit");
    fireEvent.click(plank());
    await settle();
    // The same-code line stays, nothing was sent, nothing was counted in the save.
    expect(submit).not.toHaveBeenCalled();
    expect(kit.saveStore.getSnapshot().save).toBe(before);
    await waitFor(() => expect(noteOpen()).toBe(true));
    expect(screen.getByText("Hint 1 of 1")).toBeTruthy();
  });

  it("opens each hint of a Fix after 2 quiet minutes, then Show me glows; 119 seconds is not enough", async () => {
    await act(async () => void show(FIX));
    expect(screen.queryByRole("button", { name: "Hint" })).toBeNull();
    await later(119);
    expect(screen.queryByRole("button", { name: "Hint" })).toBeNull();
    await later(2);
    await waitFor(() => expect(noteOpen()).toBe(true));
    expect(screen.getByText("Hint 1 of 3")).toBeTruthy();
    await later(121);
    await waitFor(() => expect(screen.getByText("Hint 2 of 3")).toBeTruthy());
    // Show me opens with the 2nd hint but only glows once every hint is open.
    expect(screen.getByRole("button", { name: "Show me" }).getAttribute("data-attention")).not.toBe("true");
    await later(121);
    await waitFor(() => expect(screen.getByText("Hint 3 of 3")).toBeTruthy());
    await waitFor(() => expect(screen.getByRole("button", { name: "Show me" }).getAttribute("data-attention")).toBe("true"));
  });
});
