// @vitest-environment jsdom
import { act, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { KIT_COPY } from "@/components/screens/kit/copy";
import { LessonStepScreen } from "@/components/screens/lesson/LessonStepScreen";
import type { Lesson, LessonStep } from "@/lib/ui/lessonSteps";
import { setMotionOverride } from "@/lib/stores/settings";
import { renderWithKit as render } from "./lib/fixtureKitProvider";
import { resetShellState, stubShellGlobals } from "./lib/shellEnv";

vi.mock("next/font/local", () => ({ default: (options: { readonly variable?: string }) => ({ className: "nf", variable: options.variable ?? "v", style: { fontFamily: "x" } }) }));
vi.mock("@/lib/audio/bus", () => ({ getAudioBus: () => ({ playSfx: () => undefined, unlock: async () => "running" }) }));
vi.mock("@/components/world/islands/registry", () => import("./lib/registryMock"));
vi.mock("@/lib/ui/run/kit", async (importOriginal) => (await import("./lib/kitMock")).kitModule(importOriginal));
vi.mock("@monaco-editor/react", () => ({ loader: { config: vi.fn(), init: vi.fn(() => new Promise(() => undefined)) } }));

const base = { server: null, goal: "Goal.", fileName: "Strategy.java", question: null, blanks: null, lines: null, run: null, frameLines: null, frameFiles: null, lineFiles: null, plot: null } as const;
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
});
afterEach(() => {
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

  it("Fill: capitals and wrapping get their approved lines", () => {
    show([FILL], FILL.id);
    const input = screen.getByRole("textbox");
    fireEvent.change(input, { target: { value: "MoveEast" } });
    fireEvent.click(plank());
    expect(screen.getByText(/Java is exact about capital letters\./)).toBeTruthy();
    fireEvent.change(input, { target: { value: "moveEast()" } });
    fireEvent.click(plank());
    expect(screen.getByText(/The brackets are already in the code\. Type only the name\./)).toBeTruthy();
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
  it("the right end of the step row carries the flat Lesson tag and the IB tag, and neither is a button", () => {
    show([PREDICT], PREDICT.id);
    const lessonTag = document.querySelector<HTMLElement>('[data-kit-part="lessonTag"]');
    const ib = document.querySelector<HTMLElement>('[data-kit-part="ibTag"]');
    expect(lessonTag?.textContent).toBe("Lesson");
    expect(ib?.textContent).toBe("IB B2.3.1 · SL");
    expect(lessonTag?.tagName).toBe("SPAN");
    expect(ib?.tagName).toBe("SPAN");
    expect(screen.queryByRole("button", { name: "Lesson" })).toBeNull();
    expect(lessonTag?.closest('[role="group"][aria-label="Lesson steps"]')).not.toBeNull();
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
