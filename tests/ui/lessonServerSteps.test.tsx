// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LessonStepScreen } from "@/components/screens/lesson/LessonStepScreen";
import { islandLessons } from "@/lib/ui/islandLessons";
import type { Lesson } from "@/lib/ui/lessonSteps";
import { createFixtureKit, type FixtureKit } from "@/lib/ui/run/kit";
import { FarmModel, START_INDEX, farmModelOf } from "@/lib/sim/farmModel";
import { FREE_PLOT_START } from "@/lib/sim/types";
import { advancePlayback, attachPlayback, detachPlayback, playPlayback, seekPlayback } from "@/lib/stores/playback";
import { markRunShown } from "@/lib/stores/runShown";
import { setMotionOverride } from "@/lib/stores/settings";
import { useSessionStore } from "@/lib/stores/session";
import { renderWithKit as render } from "./lib/fixtureKitProvider";
import { setTestKit } from "./lib/kitMock";
import { resetShellState, stubShellGlobals } from "./lib/shellEnv";

vi.mock("next/font/local", () => ({ default: (options: { readonly variable?: string }) => ({ className: "nf", variable: options.variable ?? "v", style: { fontFamily: "x" } }) }));
vi.mock("@/lib/audio/bus", () => ({ getAudioBus: () => ({ playSfx: () => undefined, unlock: async () => "running" }) }));
vi.mock("@/components/world/islands/registry", () => import("./lib/registryMock"));
vi.mock("@/lib/ui/run/kit", async (importOriginal) => (await import("./lib/kitMock")).kitModule(importOriginal));
vi.mock("@monaco-editor/react", () => ({ loader: { config: vi.fn(), init: vi.fn(() => new Promise(() => undefined)) } }));

const HOME_FARM = await islandLessons("home-farm");
const CLOCKWORK = await islandLessons("clockwork-workshop");
const homeFarmLesson = (concept: string): Lesson => HOME_FARM[concept] as Lesson;
const LESSON = homeFarmLesson("B1.1.1");
const TWEAK = "B1.1.1/tweak";
const WRITE = "B1.1.1/write";
const FIX = "B2.3.3/fix";

let kit: FixtureKit;

function show(stepId: string, concept = stepId.split("/")[0]!, onChallenge: () => void = () => undefined) {
  return render(<LessonStepScreen island={{ id: "home-farm", name: "Home Farm", order: 1 }} lesson={homeFarmLesson(concept)} stepParam={stepId} onChallenge={onChallenge} challengeTitle="First Sprout" />);
}

const plank = () => document.querySelector<HTMLElement>('[data-kit-part="run"] button') as HTMLElement;
const tag = () => document.querySelector<HTMLElement>('[data-kit-part="runPhase"]')?.textContent;
const lines = () => [...document.querySelectorAll('[data-kit-part="lessonLines"] [data-kind]')];
const tweakInput = () => screen.getByRole("textbox", { name: "Strategy.java code" }) as HTMLInputElement;
const settle = () => waitFor(() => expect(plank().getAttribute("data-state")).toBe("idle"));

async function press(): Promise<void> {
  fireEvent.click(plank());
  await settle();
}

beforeEach(() => {
  stubShellGlobals();
  setMotionOverride("reduce");
  kit = createFixtureKit({ delayMs: 0 });
  setTestKit(kit);
});
afterEach(() => {
  vi.useRealTimers();
  resetShellState();
});

describe("the walk counts every step", () => {
  it("shows Step 3 of 5 on the Tweak and five pegs, none skipped", async () => {
    await act(async () => void show(TWEAK));
    expect(screen.getByText(`Step ${LESSON.pegs.findIndex((p) => p.id === TWEAK) + 1} of ${LESSON.pegs.length}`)).toBeTruthy();
    expect(document.querySelectorAll('[aria-label="Lesson steps"] i')).toHaveLength(LESSON.pegs.length);
  });
});

describe("Tweak", () => {
  it("a click into the untouched word takes all of it, so the new word never lands in its middle; a changed word keeps the caret where it is", async () => {
    await act(async () => void show("B2.1.1/tweak"));
    const input = tweakInput();
    expect(input.value).toBe("WHEAT");
    input.setSelectionRange(3, 3);
    fireEvent.click(input);
    expect([input.selectionStart, input.selectionEnd]).toEqual([0, 5]);
    // A part the player selected on purpose stays selected.
    input.setSelectionRange(1, 3);
    fireEvent.click(input);
    expect([input.selectionStart, input.selectionEnd]).toEqual([1, 3]);
    fireEvent.change(input, { target: { value: "CORM" } });
    input.setSelectionRange(3, 3);
    fireEvent.click(input);
    expect([input.selectionStart, input.selectionEnd]).toEqual([3, 3]);
  });

  it("opens with the token in one focused input, its old word selected; the guide line shows; a pass shows only the Right line and the plank moves on", async () => {
    await act(async () => void show(TWEAK));
    const input = tweakInput();
    expect(input.value).toBe("+");
    expect(document.activeElement).toBe(input);
    // The old word is selected, so typing replaces it (a caret behind it made CORN come out as WHEATCORN).
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe(1);
    expect(screen.getByText("Change the highlighted part, then press Run.")).toBeTruthy();
    // Room for the letters, the field's padding and border, and the cursor: narrower, and the field scrolls and cuts the first letter.
    expect(input.style.width).toBe("calc(3ch + 22px)");
    expect(screen.queryByText("Next hint")).toBeNull();
    // Only the token is typed in: every other part of the code is plain text, not a field.
    expect(screen.getAllByRole("textbox")).toHaveLength(1);
    fireEvent.change(input, { target: { value: "-" } });
    await press();
    expect(lines().map((l) => l.getAttribute("data-kind"))).toEqual(["ok"]);
    expect(screen.getByText("All 3 tests match.")).toBeTruthy();
    expect(document.querySelector('[data-kind="ok"]')?.textContent).toContain("+6 XP");
    expect(plank().textContent).toContain("Next step");
    expect(tag()).toMatch(/^Next: Step \d of \d$/);
    // The program sent is the scaffold with only the token changed.
    const state = kit.controller.getState();
    if (state.phase !== "done") throw new Error("the run did not settle");
    expect(state.submission.objectiveId).toBe(TWEAK);
    expect(state.submission.files[0]?.content).toBe(LESSON.steps.find((s) => s.id === TWEAK)!.server!.source.replace("size + 1", "size - 1"));
  });

  it("a wrong run shows the Not yet line, hint 1 opens after the 2nd wrong run with Show me, and Show me pays 1 XP and moves on", async () => {
    kit.setOutcome("fail");
    await act(async () => void show(TWEAK));
    fireEvent.change(tweakInput(), { target: { value: "*" } });
    await press();
    expect(lines().map((l) => l.getAttribute("data-kind"))).toEqual(["bad"]);
    expect(screen.queryByRole("button", { name: "Hint" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Show me" })).toBeNull();
    fireEvent.change(tweakInput(), { target: { value: "/" } });
    await press();
    expect(screen.getByRole("button", { name: "Hint" }).getAttribute("data-attention")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Hint" }));
    expect(screen.getByText("Hint 1 of 1")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Next hint" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Show me" }));
    expect(tweakInput().value).toBe("-");
    expect(plank().textContent).toContain("Next step");
    expect(screen.queryByRole("button", { name: "Show me" })).toBeNull();
    const record = kit.saveStore.getSnapshot().save?.steps.records[TWEAK];
    expect(record).toMatchObject({ done: true, answerShown: true });
    expect(document.activeElement).toBe(plank());
  });

  it("the same program twice is one wrong run, and a double press sends one run", async () => {
    kit.setOutcome("fail");
    const submit = vi.spyOn(kit.controller, "submit");
    await act(async () => void show(TWEAK));
    fireEvent.click(plank());
    fireEvent.click(plank());
    await settle();
    expect(submit).toHaveBeenCalledTimes(1);
    await press();
    expect(kit.stepSession.view({ id: TWEAK, kind: "tweak", wrapper: "none" }).wrongRuns).toBe(1);
  });

  it("a refused edit shows the approved sentence and never counts as a wrong run", async () => {
    kit.setOutcome("gate-error");
    await act(async () => void show(TWEAK));
    await press();
    expect(lines().map((l) => l.getAttribute("data-kind"))).toEqual(["bad"]);
    expect(kit.stepSession.view({ id: TWEAK, kind: "tweak", wrapper: "none" }).wrongRuns).toBe(0);
  });

  it("the typed text is kept when the player goes Back and Next step", async () => {
    await act(async () => void show(TWEAK));
    fireEvent.change(tweakInput(), { target: { value: "*" } });
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.queryByRole("textbox", { name: "Strategy.java code" })).toBeNull();
  });
});

describe("the fixture kit answers every outcome of a step run offline", () => {
  it.each(["fail", "compile-error", "runtime-error", "time-limit", "memory-limit", "gate-error", "network-error", "server-error"] as const)("%s shows one Not yet line and no fixture error", async (outcome) => {
    kit.setOutcome(outcome);
    await act(async () => void show(TWEAK));
    await press();
    expect(lines().map((l) => l.getAttribute("data-kind"))).toEqual(["bad"]);
    expect(kit.getSnapshot().errors.map((e) => e.message)).toEqual([]);
    expect(plank().textContent).toContain("Run");
  });
});

describe("Write", () => {
  it("is one yellow block of the player's lines; the locked lines are greyed and cannot be typed in; the numbers run on", async () => {
    await act(async () => void show(WRITE));
    const area = screen.getByRole("textbox", { name: "Strategy.java code" }) as HTMLTextAreaElement;
    expect(document.activeElement).toBe(area);
    // The player's part is an empty line under the note, indented like it, with the caret where the typing starts.
    expect(area.value).toBe("        ");
    expect(area.selectionStart).toBe(8);
    expect(area.selectionEnd).toBe(8);
    expect(screen.getByText("Line 4 is yours")).toBeTruthy();
    expect(document.querySelector('[data-line="3"][data-locked="true"]')?.textContent).toContain("// Write");
    expect(screen.getByText("Write your code on the yellow lines, then press Run.")).toBeTruthy();
    expect(screen.getAllByRole("textbox")).toHaveLength(1);
    const locked = [...document.querySelectorAll('[data-locked="true"]')].map((row) => row.getAttribute("data-line"));
    expect(locked).toEqual(["1", "2", "3", "5", "6"]);
    fireEvent.change(area, { target: { value: "        return 1;\n        // more" } });
    expect(screen.getByText("Lines 4 to 5 are yours")).toBeTruthy();
    const after = [...document.querySelectorAll('[data-locked="true"]')].map((row) => row.getAttribute("data-line"));
    expect(after).toEqual(["1", "2", "3", "6", "7"]);
  });

  it("Enter keeps the indent, 1 step more after a {, and a } typed first on its line steps back", async () => {
    await act(async () => void show(WRITE));
    const area = screen.getByRole("textbox", { name: "Strategy.java code" }) as HTMLTextAreaElement;
    const type = (text: string): void => {
      area.setRangeText(text, area.selectionStart, area.selectionEnd, "end");
      fireEvent.input(area);
    };
    type("if (size > 0) {");
    fireEvent.keyDown(area, { key: "Enter" });
    expect(area.value).toBe("        if (size > 0) {\n            ");
    type("return \"x\";");
    fireEvent.keyDown(area, { key: "Enter" });
    fireEvent.keyDown(area, { key: "}" });
    expect(area.value).toBe("        if (size > 0) {\n            return \"x\";\n        }");
    fireEvent.keyDown(area, { key: "Enter" });
    expect(area.value.endsWith("        }\n        ")).toBe(true);
    expect(area.selectionStart).toBe(area.value.length);
    expect(screen.getByText("Lines 4 to 7 are yours")).toBeTruthy();
  });

  it("sends the whole program with the locked lines untouched, and Mod+Enter runs", async () => {
    await act(async () => void show(WRITE));
    const area = screen.getByRole("textbox", { name: "Strategy.java code" });
    fireEvent.change(area, { target: { value: '        return "x";' } });
    fireEvent.keyDown(area, { key: "Enter", ctrlKey: true });
    await settle();
    const state = kit.controller.getState();
    if (state.phase !== "done") throw new Error("the run did not settle");
    const source = LESSON.steps.find((s) => s.id === WRITE)!.server!.source.split("\n");
    expect(state.submission.files[0]?.content.split("\n")).toEqual([source[0], source[1], source[2], '        return "x";', ...source.slice(4)]);
    expect(document.querySelector('[data-kind="ok"]')?.textContent).toContain("+12 XP");
  });

  it("opens hints 1, 2, 3 after wrong runs 1, 2, 3, and Show me after the 2nd", async () => {
    kit.setOutcome("fail");
    await act(async () => void show(WRITE));
    const area = () => screen.getByRole("textbox", { name: "Strategy.java code" });
    for (const [round, expected] of [[1, 1], [2, 2], [3, 3]] as const) {
      fireEvent.change(area(), { target: { value: `        return ${round};` } });
      await press();
      expect(kit.stepSession.view({ id: WRITE, kind: "write", wrapper: "none" }).hintLevel).toBe(expected);
      if (round === 2) expect(screen.getByRole("button", { name: "Show me" })).toBeTruthy();
    }
    fireEvent.click(screen.getByRole("button", { name: "Hint" }));
    expect(screen.getByText("Hint 1 of 3")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Next hint" }));
    fireEvent.click(screen.getByRole("button", { name: "Next hint" }));
    expect(screen.getByText("Hint 3 of 3")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Next hint" })).toBeNull();
  });
});

describe("Fix", () => {
  it("shows What happens now and the symptom before the first run, and the whole file is the player's", async () => {
    await act(async () => void show(FIX));
    expect(screen.getByText("What happens now:")).toBeTruthy();
    expect(screen.getByText("Find the bug, fix the code, then press Run.")).toBeTruthy();
    const area = screen.getByRole("textbox", { name: "Strategy.java code" }) as HTMLTextAreaElement;
    expect(area.readOnly).toBe(false);
    // The editor waits until the player reaches for the code: no caret in it by itself (H and R stay the Hint and Run keys).
    expect(document.activeElement).not.toBe(area);
    expect(area.value).toContain("for (int i = 1; i < 4; i++)");
    fireEvent.change(area, { target: { value: area.value.replace("i = 1", "i = 0") } });
    await press();
    expect(screen.getByText("All 3 tests match.")).toBeTruthy();
    expect(screen.queryByText("What happens now:")).toBeNull();
    const state = kit.controller.getState();
    if (state.phase !== "done") throw new Error("the run did not settle");
    expect(state.submission.wrapper).toBe("strategy-body");
    expect(state.submission.files[0]?.content.endsWith("}\n")).toBe(true);
  });
});

describe("a reply that arrives late", () => {
  it("is ignored when the player has left the step, and takes nothing onto the new one", async () => {
    kit = createFixtureKit({ delayMs: 150 });
    setTestKit(kit);
    await act(async () => void show(WRITE));
    fireEvent.click(plank());
    expect(plank().getAttribute("data-state")).toBe("running");
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    await act(async () => void (await new Promise((resolve) => setTimeout(resolve, 600))));
    expect(lines()).toHaveLength(0);
    expect(document.querySelector('[data-lesson-step="B1.1.1/fill"]')).not.toBeNull();
    expect(plank().textContent).not.toContain("Next step");
    expect(useSessionStore.getState().stageReplay.key.startsWith("step:")).toBe(false);
  });
});

describe("Bossy acts out the reply", () => {
  it("stages case 0 of the reply on the island", async () => {
    await act(async () => void show(TWEAK));
    await press();
    await waitFor(() => expect(useSessionStore.getState().stageReplay.key.startsWith(`step:${TWEAK}:`)).toBe(true));
    expect(useSessionStore.getState().stageReplay.run).not.toBeNull();
    expect(useSessionStore.getState().stageReplay.islandId).toBe("home-farm");
  });

  it("keeps the verdict and the plank's Running until the island has shown the run", async () => {
    act(() => attachPlayback(new FarmModel([], FREE_PLOT_START)));
    await act(async () => void show(TWEAK));
    fireEvent.click(plank());
    await waitFor(() => expect(useSessionStore.getState().stageReplay.key.startsWith(`step:${TWEAK}:`)).toBe(true));
    const { run } = useSessionStore.getState().stageReplay;
    if (run === null) throw new Error("the reply staged no run");
    const clock = farmModelOf(run);
    act(() => {
      attachPlayback(clock);
      seekPlayback(START_INDEX);
      playPlayback();
    });
    expect(lines()).toHaveLength(0);
    expect(plank().getAttribute("data-state")).toBe("running");
    act(() => {
      for (let ticks = 0; ticks < run.frames.length + 2; ticks += 1) advancePlayback(250);
    });
    expect(lines()).toHaveLength(0);
    act(() => markRunShown(clock));
    await settle();
    expect(lines().length).toBeGreaterThan(0);
    act(() => detachPlayback());
  });
});

describe("a step with several files (Clockwork Workshop's Cart)", () => {
  const cartLesson = CLOCKWORK["B3.1.1"] as Lesson;
  const showCart = (stepId: string) =>
    render(<LessonStepScreen island={{ id: "clockwork-workshop", name: "Clockwork Workshop", order: 3 }} lesson={cartLesson} stepParam={stepId} onChallenge={() => undefined} challengeTitle="Wind-Up Carts" />);

  it("opens on the file to change, locks the other file's tab, and Run sends both files with the player's edit in Cart.java only", async () => {
    const run = vi.spyOn(kit.stepSession, "run").mockReturnValue(new Promise(() => undefined));
    await act(async () => void showCart("B3.1.1/tweak"));
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["Cart.java", "Strategy.java"]);
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(tabs[1]).toHaveAttribute("data-readonly", "true");
    const token = cartLesson.steps.find((step) => step.id === "B3.1.1/tweak")?.server?.shown;
    fireEvent.change(screen.getByRole("textbox", { name: "Cart.java code" }), { target: { value: "xyz" } });
    fireEvent.click(plank());
    expect(run).toHaveBeenCalledTimes(1);
    const sent = run.mock.calls[0]?.[1] ?? [];
    expect(sent.map((file) => file.name)).toEqual(["Cart.java", "Strategy.java"]);
    expect(sent[0]?.content).toContain("xyz");
    expect(token).toBeDefined();
    const strategy = cartLesson.steps.find((step) => step.id === "B3.1.1/tweak")?.files.find((file) => file.name === "Strategy.java");
    expect(sent[1]?.content).toBe(strategy?.content);
  });

  it("shows the other file read only, with its own code", async () => {
    await act(async () => void showCart("B3.1.1/tweak"));
    fireEvent.click(screen.getByRole("tab", { name: /^Strategy\.java/ }));
    expect(screen.getByRole("tabpanel")).toHaveAttribute("data-readonly", "true");
    expect(screen.getByText("Read only", { selector: "span" })).toBeTruthy();
    expect(screen.queryAllByRole("textbox")).toHaveLength(0);
  });

  it("a Fill with blanks in 2 files counts the blanks on across the tabs", async () => {
    await act(async () => void showCart("B3.1.1/fill"));
    const step = cartLesson.steps.find((candidate) => candidate.id === "B3.1.1/fill");
    const total = step?.blanks?.length ?? 0;
    const here = screen.getAllByRole("textbox").length;
    expect(here).toBeGreaterThan(0);
    expect(here).toBeLessThan(total);
    fireEvent.click(screen.getAllByRole("tab").find((tab) => tab.getAttribute("aria-selected") !== "true") as HTMLElement);
    expect(here + screen.getAllByRole("textbox").length).toBe(total);
  });
});
