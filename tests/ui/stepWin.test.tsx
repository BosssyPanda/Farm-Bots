// @vitest-environment jsdom
// The small win of a right answer in a Java lesson step (design.md change 7): one win per right answer, none for a wrong answer, Show me,
// a Watch or motion turned down; a Predict or Fill with moves says RIGHT only after Bossy has acted the run out.
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LessonStepScreen } from "@/components/screens/lesson/LessonStepScreen";
import { islandLessons } from "@/lib/ui/islandLessons";
import type { Lesson, LessonStep } from "@/lib/ui/lessonSteps";
import { createFixtureKit, type FixtureKit } from "@/lib/ui/run/kit";
import { FarmModel, START_INDEX, farmModelOf } from "@/lib/sim/farmModel";
import { FREE_PLOT_START } from "@/lib/sim/types";
import { advancePlayback, attachPlayback, detachPlayback, playPlayback, seekPlayback, usePlaybackStore } from "@/lib/stores/playback";
import { markRunShown } from "@/lib/stores/runShown";
import { setMotionOverride } from "@/lib/stores/settings";
import { clearStepWin, useStepWin } from "@/lib/stores/stepWin";
import { useSessionStore } from "@/lib/stores/session";
import { handCardOn, resetHandedOn } from "@/lib/ui/explainCards";
import { renderWithKit as render } from "./lib/fixtureKitProvider";
import { setTestKit } from "./lib/kitMock";
import { resetShellState, stubShellGlobals } from "./lib/shellEnv";
import { BETWEEN_BEAT_MS, WATCH_BEAT_MS } from "@/lib/ui/watchPace";

vi.mock("next/font/local", () => ({ default: (options: { readonly variable?: string }) => ({ className: "nf", variable: options.variable ?? "v", style: { fontFamily: "x" } }) }));
vi.mock("@/lib/audio/bus", () => ({ getAudioBus: () => ({ playSfx: () => undefined, unlock: async () => "running" }) }));
vi.mock("@/components/world/islands/registry", () => import("./lib/registryMock"));
vi.mock("@/lib/ui/run/kit", async (importOriginal) => (await import("./lib/kitMock")).kitModule(importOriginal));
vi.mock("@monaco-editor/react", () => ({ loader: { config: vi.fn(), init: vi.fn(() => new Promise(() => undefined)) } }));

const HOME_FARM = await islandLessons("home-farm");
const lessonOf = (concept: string): Lesson => HOME_FARM[concept] as Lesson;
const stepOf = (id: string): LessonStep => {
  const found = lessonOf(id.split("/")[0]!).steps.find((step) => step.id === id);
  if (found === undefined) throw new Error(`no step ${id}`);
  return found;
};

let kit: FixtureKit;

function show(stepId: string) {
  return render(<LessonStepScreen island={{ id: "home-farm", name: "Home Farm", order: 1 }} lesson={lessonOf(stepId.split("/")[0]!)} stepParam={stepId} onChallenge={() => undefined} challengeTitle="First Sprout" />);
}

const plank = () => document.querySelector<HTMLElement>('[data-kit-part="run"] button') as HTMLElement;
const lines = () => [...document.querySelectorAll('[data-kit-part="lessonLines"] [data-kind]')];
const win = () => useStepWin.getState().win;
const rightChoice = (id: string): string => {
  const question = stepOf(id).question;
  if (question === null) throw new Error("no question");
  return question.choices[question.right]!.text;
};
const wrongChoice = (id: string): string => {
  const question = stepOf(id).question;
  if (question === null) throw new Error("no question");
  return question.choices[question.right === 0 ? 1 : 0]!.text;
};
/** Presses the plank and lets its 220 ms wind-up end (full motion). */
async function press(): Promise<void> {
  fireEvent.click(plank());
  await act(async () => void (await new Promise((resolve) => setTimeout(resolve, 320))));
}
const settle = () => waitFor(() => expect(plank().getAttribute("data-state")).toBe("idle"));

function fillRight(id: string): void {
  const blanks = stepOf(id).blanks ?? [];
  const boxes = screen.getAllByRole("textbox");
  blanks.forEach((blank, i) => fireEvent.change(boxes[i]!, { target: { value: blank.accepted[0] } }));
}

/** Presses Check on a right answer of a step with moves, and plays the staged replay to its end: returns the clock, not yet shown. */
async function actOut(id: string) {
  await waitFor(() => expect(useSessionStore.getState().stageReplay.key.startsWith(`answer:${id}:`)).toBe(true));
  const { run } = useSessionStore.getState().stageReplay;
  if (run === null) throw new Error("no run was staged");
  const clock = farmModelOf(run);
  act(() => {
    attachPlayback(clock);
    seekPlayback(START_INDEX);
    playPlayback();
  });
  return { clock, run };
}

beforeEach(() => {
  stubShellGlobals();
  setMotionOverride("full");
  kit = createFixtureKit({ delayMs: 0 });
  setTestKit(kit);
  for (const concept of ["B1.1.1", "B2.3.1", "B2.3.2", "B2.3.3"]) handCardOn(concept);
});
afterEach(() => {
  act(() => {
    clearStepWin();
    detachPlayback();
  });
  resetHandedOn();
  vi.useRealTimers();
  resetShellState();
});

describe("Tweak, Fix and Write", () => {
  it("a right run gives 1 win, with RIGHT, and none before it", async () => {
    await act(async () => void show("B1.1.1/tweak"));
    expect(win()).toBeNull();
    fireEvent.change(screen.getByRole("textbox", { name: "Strategy.java code" }), { target: { value: "-" } });
    await press();
    await settle();
    expect(lines().map((line) => line.getAttribute("data-kind"))).toEqual(["ok"]);
    expect(win()).toEqual({ id: expect.any(Number), tile: null, row: expect.any(Number) });
  });

  it("a wrong run and Show me give none", async () => {
    kit.setOutcome("fail");
    await act(async () => void show("B1.1.1/tweak"));
    for (const word of ["*", "/"]) {
      fireEvent.change(screen.getByRole("textbox", { name: "Strategy.java code" }), { target: { value: word } });
      await press();
      await settle();
      expect(win()).toBeNull();
    }
    fireEvent.click(screen.getByRole("button", { name: "Show me" }));
    expect(plank().textContent).toContain("Next step");
    expect(win()).toBeNull();
  });

  it("a new run takes the win off, and leaving the step too", async () => {
    await act(async () => void show("B1.1.1/tweak"));
    fireEvent.change(screen.getByRole("textbox", { name: "Strategy.java code" }), { target: { value: "-" } });
    await press();
    await settle();
    expect(win()).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(win()).toBeNull();
  });

  it("gives none with motion turned down", async () => {
    setMotionOverride("reduce");
    await act(async () => void show("B1.1.1/tweak"));
    fireEvent.change(screen.getByRole("textbox", { name: "Strategy.java code" }), { target: { value: "-" } });
    await press();
    await settle();
    expect(lines().map((line) => line.getAttribute("data-kind"))).toEqual(["ok"]);
    expect(win()).toBeNull();
  });
});

describe("Predict and Fill without moves", () => {
  it("Predict: a wrong choice gives none, the right one gives 1 win with RIGHT, on no tile when the question names none", async () => {
    show("B1.1.1/predict");
    fireEvent.click(screen.getByRole("button", { name: wrongChoice("B1.1.1/predict") }));
    await press();
    expect(win()).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: rightChoice("B1.1.1/predict") }));
    await press();
    expect(document.querySelectorAll('[data-kind="ok"]')).toHaveLength(1);
    expect(win()).toEqual({ id: expect.any(Number), tile: null, row: expect.any(Number) });
  });

  it("Fill: a wrong word gives none, the right word gives 1 win", async () => {
    show("B1.1.1/fill");
    const boxes = screen.getAllByRole("textbox");
    fireEvent.change(boxes[0]!, { target: { value: "nope" } });
    fireEvent.change(boxes[1]!, { target: { value: "nope" } });
    await press();
    expect(win()).toBeNull();
    fillRight("B1.1.1/fill");
    await press();
    expect(document.querySelectorAll('[data-kind="ok"]')).toHaveLength(1);
    expect(win()).toEqual({ id: expect.any(Number), tile: null, row: expect.any(Number) });
  });

  it("gives none with motion turned down, and RIGHT shows at once", async () => {
    setMotionOverride("reduce");
    show("B1.1.1/predict");
    fireEvent.click(screen.getByRole("button", { name: rightChoice("B1.1.1/predict") }));
    await press();
    expect(document.querySelectorAll('[data-kind="ok"]')).toHaveLength(1);
    expect(win()).toBeNull();
  });
});

describe("Predict and Fill with moves", () => {
  it("with no island on the screen RIGHT, the XP and the win come at once", async () => {
    show("B2.3.3/predict");
    fireEvent.click(screen.getByRole("button", { name: rightChoice("B2.3.3/predict") }));
    await press();
    expect(document.querySelectorAll('[data-kind="ok"]')).toHaveLength(1);
    expect(win()).toEqual({ id: expect.any(Number), tile: { x: 4, y: 0 }, row: expect.any(Number) });
  });

  it("Predict: Bossy acts the run out first; RIGHT, the XP and the win come together when he is done, the save is paid at once", async () => {
    act(() => attachPlayback(new FarmModel([], FREE_PLOT_START)));
    const id = "B2.3.3/predict";
    show(id);
    fireEvent.click(screen.getByRole("button", { name: rightChoice(id) }));
    await press();
    const { clock, run } = await actOut(id);
    expect(kit.saveStore.getSnapshot().save?.steps.records[id]?.done).toBe(true);
    expect(plank().getAttribute("data-state")).toBe("running");
    expect(lines()).toHaveLength(0);
    expect(win()).toBeNull();
    act(() => {
      for (let ticks = 0; ticks < run.frames.length + 2; ticks += 1) advancePlayback(250);
    });
    expect(lines()).toHaveLength(0);
    expect(win()).toBeNull();
    act(() => markRunShown(clock));
    await settle();
    expect(lines().map((line) => line.getAttribute("data-kind"))).toEqual(["ok"]);
    expect(win()).toEqual({ id: expect.any(Number), tile: { x: 4, y: 0 }, row: expect.any(Number) });
    expect(plank().textContent).toContain("Next step");
  });

  it("Predict: a wrong choice acts nothing out and gives none", async () => {
    act(() => attachPlayback(new FarmModel([], FREE_PLOT_START)));
    const id = "B2.3.3/predict";
    show(id);
    fireEvent.click(screen.getByRole("button", { name: wrongChoice(id) }));
    await press();
    expect(useSessionStore.getState().stageReplay.key.startsWith("answer:")).toBe(false);
    expect(win()).toBeNull();
    expect(document.querySelectorAll('[data-kind="bad"]')).toHaveLength(1);
  });

  it("Fill: Bossy acts the run out first, then RIGHT and the win come together, round Bossy", async () => {
    act(() => attachPlayback(new FarmModel([], FREE_PLOT_START)));
    const id = "B2.3.1/fill";
    show(id);
    fillRight(id);
    await press();
    const { clock, run } = await actOut(id);
    expect(lines()).toHaveLength(0);
    expect(win()).toBeNull();
    act(() => {
      for (let ticks = 0; ticks < run.frames.length + 2; ticks += 1) advancePlayback(250);
      markRunShown(clock);
    });
    await settle();
    expect(lines().map((line) => line.getAttribute("data-kind"))).toEqual(["ok"]);
    expect(win()).toEqual({ id: expect.any(Number), tile: null, row: expect.any(Number) });
  });

  it("leaving in the middle (Back) stops it: no win, no stale replay, and the plank is not stuck", async () => {
    act(() => attachPlayback(new FarmModel([], FREE_PLOT_START)));
    const id = "B2.3.3/predict";
    show(id);
    fireEvent.click(screen.getByRole("button", { name: rightChoice(id) }));
    await press();
    await actOut(id);
    act(() => detachPlayback());
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(win()).toBeNull();
    expect(useSessionStore.getState().stageReplay.key.startsWith("answer:")).toBe(false);
    expect(kit.saveStore.getSnapshot().save?.steps.records[id]?.done).toBe(true);
  });

  it("with motion turned down it does not act out: RIGHT at once, no win", async () => {
    setMotionOverride("reduce");
    act(() => attachPlayback(new FarmModel([], FREE_PLOT_START)));
    const id = "B2.3.3/predict";
    show(id);
    fireEvent.click(screen.getByRole("button", { name: rightChoice(id) }));
    await press();
    expect(useSessionStore.getState().stageReplay.key.startsWith("answer:")).toBe(false);
    expect(document.querySelectorAll('[data-kind="ok"]')).toHaveLength(1);
    expect(win()).toBeNull();
  });
});

describe("a Watch", () => {
  it("lights every line, also the ones on which Bossy does nothing, and says what each did", () => {
    vi.useFakeTimers();
    // The Loop Repeats: for (int i = 0; i < 3; i++) { drone.watch("i", i); drone.plant(...); drone.moveEast(); }
    show("B2.3.3/watch");
    const lit = (): string | null => document.querySelector('[data-lit="true"]')?.getAttribute("data-line") ?? null;
    const tag = (): string | null => document.querySelector('[data-kit-part="watchTag"]')?.textContent ?? null;
    const stage = (): string => useSessionStore.getState().stageReplay.key;
    const frame = (frameIndex: number): void => act(() => void usePlaybackStore.setState({ frameIndex, frameCount: 7, playing: true }));
    const wait = (ms: number): void => act(() => void vi.advanceTimersByTime(ms));
    fireEvent.click(plank());
    // The plank winds up first.
    while (lit() === null) wait(20);
    // The loop asks before Bossy moves: the replay waits for it.
    expect([lit(), tag(), stage()]).toEqual(["1", "0 < 3 is true", "none"]);
    wait(BETWEEN_BEAT_MS);
    expect([lit(), tag(), stage()]).toEqual(["2", "i = 0", "none"]);
    wait(BETWEEN_BEAT_MS);
    // The last line stays lit until Bossy's first action.
    expect([lit(), stage()]).toEqual(["2", "watch:B2.3.3/watch"]);
    frame(0);
    expect([lit(), tag()]).toEqual(["3", "i = 0"]);
    wait(WATCH_BEAT_MS);
    frame(1);
    expect(lit()).toBe("4");
    wait(WATCH_BEAT_MS);
    // Back up to the for line, with the next number.
    expect([lit(), tag()]).toEqual(["1", "1 < 3 is true"]);
    wait(BETWEEN_BEAT_MS);
    expect([lit(), tag()]).toEqual(["2", "i = 1"]);
    wait(BETWEEN_BEAT_MS);
    expect([lit(), tag()]).toEqual(["2", "i = 1"]);
    frame(2);
    expect([lit(), tag()]).toEqual(["3", "i = 1"]);
  });

  it("Got it gives no win", async () => {
    vi.useFakeTimers();
    show("B2.3.1/watch");
    fireEvent.click(plank());
    act(() => void vi.advanceTimersByTime(8000));
    fireEvent.click(plank());
    expect(win()).toBeNull();
  });
});
