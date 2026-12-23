// @vitest-environment jsdom
import { act, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { KIT_COPY } from "@/components/screens/kit/copy";
import { LessonStepScreen } from "@/components/screens/lesson/LessonStepScreen";
import { cardHandedOn, handCardOn, resetHandedOn } from "@/lib/ui/explainCards";
import type { Lesson, LessonStep } from "@/lib/ui/lessonSteps";
import { setMotionOverride } from "@/lib/stores/settings";
import { renderWithKit as render } from "./lib/fixtureKitProvider";
import { resetShellState, stubShellGlobals } from "./lib/shellEnv";

vi.mock("next/font/local", () => ({ default: (options: { readonly variable?: string }) => ({ className: "nf", variable: options.variable ?? "v", style: { fontFamily: "x" } }) }));
vi.mock("@/lib/audio/bus", () => ({ getAudioBus: () => ({ playSfx: () => undefined, unlock: async () => "running" }) }));
vi.mock("@/components/world/islands/registry", () => import("./lib/registryMock"));
vi.mock("@/lib/ui/run/kit", async (importOriginal) => (await import("./lib/kitMock")).kitModule(importOriginal));
vi.mock("@monaco-editor/react", () => ({ loader: { config: vi.fn(), init: vi.fn(() => new Promise(() => undefined)) } }));

const base = { server: null, goal: "Goal.", fileName: "Strategy.java", question: null, blanks: null, lines: null, run: null, answerRun: null, frameLines: null, frameFiles: null, between: null, lineFiles: null, plot: null } as const;
/** One-file steps: the file list is the step's own code. */
const oneFile = (step: Omit<LessonStep, "files">): LessonStep => ({ ...step, files: [{ name: step.fileName, code: step.code, content: `${step.code}\n` }] });
const WATCH: LessonStep = oneFile({ ...base, id: "B2.3.1/watch", kind: "watch", title: "Watch", code: "drone.moveEast();\ndrone.moveEast();", lines: [1, 2] });
const PREDICT: LessonStep = oneFile({
  ...base,
  id: "B2.3.1/predict",
  kind: "predict",
  title: "Predict",
  code: "drone.moveEast();",
  question: { text: "Where?", right: 1, choices: [{ text: "(0, 0)", slip: "That is the start." }, { text: "(1, 0)", slip: null }] },
});
const FILL: LessonStep = oneFile({
  ...base,
  id: "B2.3.1/fill",
  kind: "fill",
  title: "Fill",
  code: "drone.________();",
  blanks: [{ accepted: ["moveEast"], wrong: [], otherwise: "Bossy needs a move here." }],
});

function lessonOf(...steps: readonly LessonStep[]): Lesson {
  return { concept: "B2.3.1", hl: false, pegs: steps.map((step) => ({ id: step.id, kind: step.kind })), steps };
}

function show(steps: readonly LessonStep[], stepId: string, challengeTitle = "First Sprout") {
  return render(
    <LessonStepScreen island={{ id: "home-farm", name: "Home Farm", order: 1 }} lesson={lessonOf(...steps)} stepParam={stepId} onChallenge={() => undefined} challengeTitle={challengeTitle} />,
  );
}

const tag = () => document.querySelector<HTMLElement>('[data-kit-part="runPhase"]');
const plank = () => document.querySelector<HTMLElement>('[data-kit-part="run"] button') as HTMLElement;
const lines = () => document.querySelectorAll('[data-kit-part="lessonLines"] [data-kind]');

beforeEach(() => {
  stubShellGlobals();
  setMotionOverride("reduce");
  // B2.3.1 has a "Bossy explains" card that opens by itself before its first step; the tests below are about the step, so the card was already handed on.
  handCardOn("B2.3.1");
});
afterEach(() => {
  resetHandedOn();
  vi.useRealTimers();
  resetShellState();
});

describe("a solved step (founder, 2026-12-22)", () => {
  it("Predict: a right answer shows only the Right line, and the tag above the plank names the next step", () => {
    show([PREDICT, FILL], PREDICT.id);
    expect(tag()?.textContent).toBe("");
    fireEvent.click(screen.getByRole("button", { name: "(0, 0)" }));
    fireEvent.click(plank());
    expect(document.querySelectorAll('[data-kind="bad"]')).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "(1, 0)" }));
    fireEvent.click(plank());
    expect(document.querySelectorAll('[data-kind="bad"]')).toHaveLength(0);
    expect(document.querySelectorAll('[data-kind="ok"]')).toHaveLength(1);
    expect(screen.getByText("(1, 0) is right.")).toBeTruthy();
    expect(tag()?.textContent).toBe("Next: Step 2 of 2");
    expect(tag()?.closest('[data-tagged="true"]')).not.toBeNull();
    expect(plank().textContent).toContain(KIT_COPY.nextStep);
  });

  it("the last step's tag names the challenge by its own title", () => {
    show([PREDICT, FILL], FILL.id, "First Sprout");
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "moveEast" } });
    fireEvent.click(plank());
    expect(screen.getByText("Every blank fits.")).toBeTruthy();
    expect(tag()?.textContent).toBe("Next: Challenge First Sprout");
    expect(plank().textContent).toContain(KIT_COPY.challenge);
  });

  it("Fill: wrong capitals are repaired and said; wrapping keeps its approved line", () => {
    show([FILL], FILL.id);
    const input = screen.getByRole("textbox");
    fireEvent.change(input, { target: { value: "moveEast()" } });
    fireEvent.click(plank());
    expect(screen.getByText(/The brackets are already in the code\. Type only the name\./)).toBeTruthy();
    fireEvent.change(input, { target: { value: "MoveEast" } });
    fireEvent.click(plank());
    expect(screen.getByText("Small typo fixed in blank 1: MoveEast is now moveEast.")).toBeTruthy();
    expect((screen.getByRole("textbox") as HTMLInputElement).value).toBe("moveEast");
    expect(screen.queryByText(/The brackets are already in the code\./)).toBeNull();
  });

  it("Fill: only the newest check's lines show", () => {
    show([FILL], FILL.id);
    const input = screen.getByRole("textbox");
    fireEvent.change(input, { target: { value: "moveEast()" } });
    fireEvent.click(plank());
    expect(screen.getByText(/The brackets are already in the code\. Type only the name\./)).toBeTruthy();
    fireEvent.change(input, { target: { value: "zzz" } });
    fireEvent.click(plank());
    expect(screen.queryByText(/The brackets are already in the code\./)).toBeNull();
  });
});

describe("a Watch that has ended", () => {
  it("says the lines have run, and the tag names what is next", () => {
    vi.useFakeTimers();
    show([WATCH, PREDICT], WATCH.id);
    expect(lines().length).toBe(0);
    fireEvent.click(plank());
    expect(screen.getByText("Line 1 is running.")).toBeTruthy();
    act(() => void vi.advanceTimersByTime(5000));
    expect(screen.getByText("All the lines have run.")).toBeTruthy();
    expect(document.querySelector('[data-kit-part="lessonLines"]')?.textContent).not.toContain("Goal.");
    expect(tag()?.textContent).toBe("Next: Step 2 of 2");
    expect(plank().textContent).toContain(KIT_COPY.gotIt);
  });
});

describe("the tags on the lesson sign (founder, 2026-12-22)", () => {
  it("the right end of the step row carries the Lesson button, which opens the card, and the flat IB tag", () => {
    show([PREDICT], PREDICT.id);
    const lessonButton = document.querySelector<HTMLElement>('[data-kit-part="lessonButton"]');
    const ib = document.querySelector<HTMLElement>('[data-kit-part="ibTag"]');
    expect(lessonButton?.textContent).toBe("Lesson");
    expect(ib?.textContent).toBe("IB B2.3.1 · SL");
    expect(lessonButton?.tagName).toBe("BUTTON");
    expect(ib?.tagName).toBe("SPAN");
    expect(screen.getByRole("button", { name: "Lesson" })).toBe(lessonButton);
    expect(lessonButton?.closest('[role="group"][aria-label="Lesson steps"]')).not.toBeNull();
  });
  it("a topic without a card shows no Lesson word at all", () => {
    render(<LessonStepScreen island={{ id: "home-farm", name: "Home Farm", order: 1 }} lesson={{ ...lessonOf(PREDICT), concept: "B9.9.9" }} stepParam={PREDICT.id} onChallenge={() => undefined} challengeTitle="x" />);
    expect(screen.queryByText("Lesson")).toBeNull();
    expect(document.querySelector('[data-kit-part="lessonButton"]')).toBeNull();
  });
  it("a Higher Level concept reads HL", () => {
    render(<LessonStepScreen island={{ id: "home-farm", name: "Home Farm", order: 1 }} lesson={{ ...lessonOf(PREDICT), hl: true }} stepParam={PREDICT.id} onChallenge={() => undefined} challengeTitle="x" />);
    expect(document.querySelector('[data-kit-part="ibTag"]')?.textContent).toBe("IB B2.3.1 · HL");
  });
});

describe("the Challenge mini button on a lesson reached from a challenge", () => {
  it("goes straight back, and only shows when the Lesson button brought the player", () => {
    const onChallenge = vi.fn();
    const props = { island: { id: "home-farm", name: "Home Farm", order: 1 }, lesson: lessonOf(PREDICT, FILL), stepParam: PREDICT.id, onChallenge, challengeTitle: "First Sprout" } as const;
    const { unmount } = render(<LessonStepScreen {...props} />);
    expect(screen.queryByRole("button", { name: "Challenge" })).toBeNull();
    unmount();
    render(<LessonStepScreen {...props} cameFromChallenge />);
    fireEvent.click(screen.getByRole("button", { name: "Challenge" }));
    expect(onChallenge).toHaveBeenCalledTimes(1);
  });
});

describe("the Bossy explains card on a lesson (design.md change 3)", () => {
  const sheet = () => document.querySelector('[data-sheet]');
  // The title stands twice while the card is open (its hidden heading and the Lesson tab, 4ce3afb8).
  const card = () => (screen.queryAllByText("Lines run in order").length > 0 ? true : null);

  it("opens by itself before the first step, with Got it on the plank (no triangle, no Next tag) and the focus on it", () => {
    resetHandedOn();
    show([PREDICT, FILL], PREDICT.id);
    expect(card()).not.toBeNull();
    expect(sheet()).not.toBeNull();
    expect(plank().textContent).toContain(KIT_COPY.gotIt);
    expect(plank().querySelector("svg")).toBeNull();
    expect(tag()?.textContent ?? "").toBe("");
    expect(document.activeElement).toBe(plank());
  });

  it("goes with Got it, leaving the step as it was, and comes back with the Lesson button", () => {
    resetHandedOn();
    show([PREDICT, FILL], PREDICT.id);
    fireEvent.click(plank());
    expect(card()).toBeNull();
    expect(screen.getByRole("button", { name: "(0, 0)" })).toBeTruthy();
    expect(plank().textContent).not.toContain(KIT_COPY.gotIt);
    fireEvent.click(screen.getByRole("button", { name: "Lesson" }));
    expect(card()).not.toBeNull();
    expect(plank().textContent).toContain(KIT_COPY.gotIt);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(card()).toBeNull();
  });

  it("does not open by itself on a later step", () => {
    resetHandedOn();
    show([PREDICT, FILL], FILL.id);
    expect(card()).toBeNull();
  });

  it("does not open again when the player came from the card's All steps button", () => {
    expect(cardHandedOn("B2.3.1")).toBe(true);
    show([PREDICT, FILL], PREDICT.id);
    expect(card()).toBeNull();
  });
});
