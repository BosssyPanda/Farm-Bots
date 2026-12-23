// @vitest-environment jsdom
// Practice on the screens: the card after a finished lesson (once a day, the real number, after the lesson's own ending), the sign on the
// map, and the questions on the lesson step screen (ticket, no step XP, the card paid, the closing line).
import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PracticeSign } from "@/components/screens/practice/PracticeSign";
import { LessonStepScreen } from "@/components/screens/lesson/LessonStepScreen";
import { setMotionOverride } from "@/lib/stores/settings";
import { usePracticeStore } from "@/lib/stores/practice";
import { handCardOn, resetHandedOn } from "@/lib/ui/explainCards";
import type { Lesson, LessonStep } from "@/lib/ui/lessonSteps";
import type { PracticeMode } from "@/lib/ui/practice/mode";
import { createFixtureKit, type FixtureKit } from "@/lib/ui/run/kit";
import { renderWithKit as render } from "./lib/fixtureKitProvider";
import { setTestKit } from "./lib/kitMock";
import { resetShellState, stubShellGlobals } from "./lib/shellEnv";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }), usePathname: () => "/map" }));
vi.mock("next/font/local", () => ({ default: (options: { readonly variable?: string }) => ({ className: "nf", variable: options.variable ?? "v", style: { fontFamily: "x" } }) }));
vi.mock("@/lib/audio/bus", () => ({ getAudioBus: () => ({ playSfx: () => undefined, unlock: async () => "running" }) }));
vi.mock("@/components/world/islands/registry", () => import("./lib/registryMock"));
vi.mock("@/lib/ui/run/kit", async (importOriginal) => (await import("./lib/kitMock")).kitModule(importOriginal));
vi.mock("@monaco-editor/react", () => ({ loader: { config: vi.fn(), init: vi.fn(() => new Promise(() => undefined)) } }));

const base = { server: null, goal: "Goal.", fileName: "Strategy.java", question: null, blanks: null, lines: null, run: null, answerRun: null, frameLines: null, frameFiles: null, between: null, lineFiles: null, plot: null } as const;
const oneFile = (step: Omit<LessonStep, "files">): LessonStep => ({ ...step, files: [{ name: step.fileName, code: step.code, content: `${step.code}\n` }] });
const FILL: LessonStep = oneFile({ ...base, id: "B2.3.1/fill", kind: "fill", title: "Fill", code: "drone.________();", blanks: [{ accepted: ["moveEast"], wrong: [], otherwise: "Bossy needs a move here." }] });
const PREDICT: LessonStep = oneFile({
  ...base,
  id: "B2.3.2/predict-2",
  kind: "predict",
  title: "Predict",
  code: "drone.moveEast();",
  question: { text: "Where?", right: 1, choices: [{ text: "(0, 0)", slip: "That is the start." }, { text: "(1, 0)", slip: null }] },
});
const lessonOf = (concept: string, ...steps: LessonStep[]): Lesson => ({ concept, hl: false, pegs: steps.map((step) => ({ id: step.id, kind: step.kind })), steps });

let kit: FixtureKit;
const plank = () => document.querySelector<HTMLElement>('[data-kit-part="run"] button') as HTMLElement;
const offerCard = () => document.querySelector('[data-practice="offer"]');
const TODAY_OLD = "2026-01-01";

/** Puts 3 topics on the list that are due now (their step is the 1st return): B1.1.1, B2.3.2 and B2.3.3. */
function dueTopics(): void {
  kit.saveStore.update((save) => ({
    ...save,
    review: {
      ...save.review,
      topics: {
        "B1.1.1": { stage: 1, due: TODAY_OLD, lessons: 0, step: "B1.1.1/predict", tries: 2 },
        "B2.3.2": { stage: 1, due: TODAY_OLD, lessons: 0, step: "B2.3.2/fill", tries: 3 },
        "B2.3.3": { stage: 1, due: TODAY_OLD, lessons: 0, step: "B2.3.3/fill", tries: 2 },
      },
    },
  }));
}

function showLesson(onChallenge: () => void = () => undefined) {
  return render(<LessonStepScreen island={{ id: "home-farm", name: "Home Farm", order: 1 }} lesson={lessonOf("B2.3.1", FILL)} stepParam={FILL.id} onChallenge={onChallenge} challengeTitle="First Sprout" />);
}

async function press(): Promise<void> {
  fireEvent.click(plank());
  await act(async () => void (await new Promise((resolve) => setTimeout(resolve, 20))));
}

beforeEach(() => {
  stubShellGlobals();
  setMotionOverride("reduce");
  kit = createFixtureKit({ delayMs: 0 });
  setTestKit(kit);
  handCardOn("B2.3.1");
  push.mockClear();
});
afterEach(() => {
  act(() => usePracticeStore.getState().end());
  resetHandedOn();
  resetShellState();
});

describe("the card after a finished lesson", () => {
  it("comes after the lesson's own ending, says the real number, and Later goes on to the challenge", async () => {
    dueTopics();
    const onChallenge = vi.fn();
    showLesson(onChallenge);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "moveEast" } });
    await press();
    // The ending first: RIGHT and the XP, the plank says Challenge, and no card yet.
    expect(document.querySelectorAll('[data-kind="ok"]')).toHaveLength(1);
    expect(offerCard()).toBeNull();
    expect(plank().textContent).toContain("Challenge");
    await press();
    expect(onChallenge).not.toHaveBeenCalled();
    expect(offerCard()).not.toBeNull();
    expect(screen.getByText("3 questions from lessons you found hard. About 2 minutes.")).toBeTruthy();
    expect(document.querySelectorAll('[data-practice="offer"] li')).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "Later" }));
    expect(onChallenge).toHaveBeenCalledTimes(1);
    expect(usePracticeStore.getState().run).toBeNull();
  });

  it("Start goes on to the challenge and starts the 3 questions", async () => {
    dueTopics();
    const onChallenge = vi.fn();
    showLesson(onChallenge);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "moveEast" } });
    await press();
    await press();
    fireEvent.click(within(offerCard() as HTMLElement).getByRole("button", { name: "Start" }));
    expect(onChallenge).toHaveBeenCalledTimes(1);
    expect(usePracticeStore.getState().run).toMatchObject({ from: "lesson", index: 0 });
    expect(usePracticeStore.getState().run?.cards.map((card) => card.concept)).toEqual(["B2.3.2", "B1.1.1", "B2.3.3"]);
  });

  it("comes once a day: not again after it was offered, and not with nothing due", async () => {
    dueTopics();
    const first = showLesson();
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "moveEast" } });
    await press();
    await press();
    expect(offerCard()).not.toBeNull();
    first.unmount();
    const onChallenge = vi.fn();
    showLesson(onChallenge);
    // The step is solved already (the page remembers it), so the one press is the lesson's last plank.
    await press();
    expect(offerCard()).toBeNull();
    expect(onChallenge).toHaveBeenCalledTimes(1);
  });

  it("does not come when no question is due", async () => {
    const onChallenge = vi.fn();
    showLesson(onChallenge);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "moveEast" } });
    await press();
    await press();
    expect(offerCard()).toBeNull();
    expect(onChallenge).toHaveBeenCalledTimes(1);
  });

  it("says 1 question when 1 is due", async () => {
    kit.saveStore.update((save) => ({ ...save, review: { ...save.review, topics: { "B1.1.1": { stage: 1, due: TODAY_OLD, lessons: 0, step: "B1.1.1/predict", tries: 2 } } } }));
    showLesson();
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "moveEast" } });
    await press();
    await press();
    expect(screen.getByText("1 question from a lesson you found hard. About 1 minute.")).toBeTruthy();
  });
});

describe("the sign on the map", () => {
  it("shows the real number while questions wait, and a press starts the practice on the island of the first question", () => {
    dueTopics();
    render(<PracticeSign />);
    const sign = screen.getByRole("button", { name: "Practice, 3 questions waiting" });
    expect(document.querySelector('[data-practice="count"]')?.textContent).toBe("3");
    fireEvent.click(sign);
    expect(usePracticeStore.getState().run).toMatchObject({ from: "map" });
    expect(push).toHaveBeenCalledWith("/island/home-farm");
  });

  it("is not there when nothing is due", () => {
    render(<PracticeSign />);
    expect(screen.queryByRole("button", { name: /Practice/ })).toBeNull();
  });
});

describe("a practice question on the lesson step screen", () => {
  function mode(over: Partial<PracticeMode> = {}): PracticeMode {
    return { label: "Practice 2 of 3", index: 1, total: 3, last: false, closing: false, onAnswered: vi.fn(() => 6), onWrong: vi.fn(), onNext: vi.fn(), onEnd: vi.fn(), ...over };
  }
  const showQuestion = (practice: PracticeMode) => render(<LessonStepScreen island={{ id: "home-farm", name: "Home Farm", order: 1 }} lesson={lessonOf("B2.3.2", PREDICT)} stepParam={null} onChallenge={() => undefined} challengeTitle="" practice={practice} />);

  it("says Practice 2 of 3, pays the card on the first right answer and never writes the step's own record", async () => {
    const practice = mode();
    showQuestion(practice);
    expect(screen.getByText("Practice 2 of 3")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "(1, 0)" }));
    await press();
    expect(practice.onAnswered).toHaveBeenCalledWith(true);
    expect(document.querySelector('[data-kind="ok"]')?.textContent).toContain("+6 XP");
    expect(plank().textContent).toContain("Next question");
    expect(kit.saveStore.getSnapshot().save?.steps.records["B2.3.2/predict-2"]).toBeUndefined();
    await press();
    expect(practice.onNext).toHaveBeenCalledTimes(1);
  });

  it("a wrong answer first means the question was not right first time", async () => {
    const practice = mode({ last: true });
    showQuestion(practice);
    fireEvent.click(screen.getByRole("button", { name: "(0, 0)" }));
    await press();
    fireEvent.click(screen.getByRole("button", { name: "(1, 0)" }));
    await press();
    expect(practice.onAnswered).toHaveBeenCalledWith(false);
    expect(practice.onWrong).toHaveBeenCalledTimes(1); // written at once, so leaving gives no second first try
    expect(plank().textContent).toContain("Done");
  });

  it("after the last question one closing line, and Back ends the practice", async () => {
    const practice = mode({ last: true, closing: true });
    showQuestion(practice);
    expect(screen.getByText("That is all for now. Well done.")).toBeTruthy();
    expect(plank().textContent).toContain("Back");
    await press();
    expect(practice.onEnd).toHaveBeenCalledTimes(1);
  });

  it("does not open the topic's card by itself, and the Lesson button stays reachable", () => {
    resetHandedOn();
    showQuestion(mode());
    expect(document.querySelector("[data-sheet]")).toBeNull();
    expect(screen.queryByRole("button", { name: "Lesson" })).not.toBeNull();
  });
});
