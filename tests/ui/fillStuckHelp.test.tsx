// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LessonStepScreen } from "@/components/screens/lesson/LessonStepScreen";
import type { Lesson, LessonStep } from "@/lib/ui/lessonSteps";
import type { PracticeMode } from "@/lib/ui/practice/mode";
import { setMotionOverride } from "@/lib/stores/settings";
import { createFixtureKit, type FixtureKit } from "@/lib/ui/run/kit";
import { handCardOn, resetHandedOn } from "@/lib/ui/explainCards";
import { stuckTiming } from "@/lib/ui/useStuck";
import { renderWithKit as render } from "./lib/fixtureKitProvider";
import { setTestKit } from "./lib/kitMock";
import { resetShellState, stubShellGlobals } from "./lib/shellEnv";

vi.mock("next/font/local", () => ({ default: (options: { readonly variable?: string }) => ({ className: "nf", variable: options.variable ?? "v", style: { fontFamily: "x" } }) }));
vi.mock("@/lib/audio/bus", () => ({ getAudioBus: () => ({ playSfx: () => undefined, unlock: async () => "running" }) }));
vi.mock("@/components/world/islands/registry", () => import("./lib/registryMock"));
vi.mock("@/lib/ui/run/kit", async (importOriginal) => (await import("./lib/kitMock")).kitModule(importOriginal));
vi.mock("@monaco-editor/react", () => ({ loader: { config: vi.fn(), init: vi.fn(() => new Promise(() => undefined)) } }));

const base = { server: null, goal: "Goal.", fileName: "Strategy.java", question: null, lines: null, run: null, answerRun: null, frameLines: null, frameFiles: null, between: null, lineFiles: null, plot: null } as const;
const code = "int a = ________;\nint b = ________;";
const FILL: LessonStep = {
  ...base,
  id: "B2.3.1/fill",
  kind: "fill",
  title: "Fill",
  code,
  blanks: [
    { accepted: ["size", "len"], wrong: [], otherwise: "The first one is a name." },
    { accepted: ["7"], wrong: [], otherwise: "The second one is a number." },
  ],
  files: [{ name: "Strategy.java", code, content: `${code}\n` }],
};
const lesson: Lesson = { concept: "B2.3.1", hl: false, pegs: [{ id: FILL.id, kind: "fill" }], steps: [FILL] };

let kit: FixtureKit;
let clock = 1_800_000_000_000;
const plank = () => document.querySelector<HTMLElement>('[data-kit-part="run"] button') as HTMLElement;
const boxes = (): HTMLInputElement[] => screen.getAllByRole("textbox") as HTMLInputElement[];
const showMe = () => screen.queryByRole("button", { name: "Show me" });
const badLines = (): string[] => [...document.querySelectorAll('[data-kind="bad"]')].map((node) => node.textContent ?? "");
async function later(seconds: number): Promise<void> {
  clock += seconds * 1000;
  await act(async () => new Promise((resolve) => setTimeout(resolve, 60)));
}
function show(practice: PracticeMode | null = null) {
  return render(<LessonStepScreen island={{ id: "home-farm", name: "Home Farm", order: 1 }} lesson={lesson} stepParam={FILL.id} onChallenge={() => undefined} challengeTitle="First Sprout" practice={practice} />);
}
const practiceMode = () => {
  const onAnswered = vi.fn(() => 6);
  const onWrong = vi.fn();
  const mode: PracticeMode = { label: "Practice 1 of 1", index: 0, total: 1, last: true, closing: false, onAnswered, onWrong, onNext: () => undefined, onEnd: () => undefined };
  return { mode, onAnswered, onWrong };
};

beforeEach(() => {
  stubShellGlobals();
  setMotionOverride("reduce");
  kit = createFixtureKit({ delayMs: 0 });
  setTestKit(kit);
  handCardOn("B2.3.1");
  clock = 1_800_000_000_000;
  stuckTiming.tickMs = 20;
  vi.spyOn(Date, "now").mockImplementation(() => clock);
});
afterEach(() => {
  stuckTiming.tickMs = 1000;
  vi.restoreAllMocks();
  resetHandedOn();
  resetShellState();
});

describe("Bossy helps by himself in a Fill (owner order 2026-12-23)", () => {
  it("after the 2nd wrong check Show me opens and glows; it keeps the blank that was right, writes the other, and pays 1 XP", async () => {
    await act(async () => void show());
    fireEvent.change(boxes()[0]!, { target: { value: "size" } });
    fireEvent.change(boxes()[1]!, { target: { value: "x" } });
    fireEvent.click(plank());
    expect(showMe()).toBeNull();
    fireEvent.change(boxes()[1]!, { target: { value: "y" } });
    fireEvent.click(plank());
    await waitFor(() => expect(showMe()?.getAttribute("data-attention")).toBe("true"));
    fireEvent.click(showMe() as HTMLElement);
    expect(boxes().map((box) => box.value)).toEqual(["size", "7"]);
    expect(document.querySelectorAll('[data-kind="bad"], [data-kind="ok"]')).toHaveLength(0);
    expect(showMe()).toBeNull();
    expect(kit.saveStore.getSnapshot().save?.steps.records[FILL.id]).toMatchObject({ done: true, answerShown: true, xpPaid: 1 });
  });

  it("after 2 quiet minutes the first open blank's line shows with no wrong try; 2 more open Show me", async () => {
    await act(async () => void show());
    await later(119);
    expect(badLines()).toHaveLength(0);
    await later(2);
    await waitFor(() => expect(badLines()).toHaveLength(1));
    expect(badLines()[0]).toContain("Blank 1: The first one is a name.");
    expect(showMe()).toBeNull();
    // Nothing was counted and no blank is marked red.
    expect(document.querySelectorAll('[aria-invalid="true"]')).toHaveLength(0);
    await later(121);
    await waitFor(() => expect(showMe()?.getAttribute("data-attention")).toBe("true"));
    fireEvent.click(showMe() as HTMLElement);
    expect(boxes().map((box) => box.value)).toEqual(["size", "7"]);
  });

  it("a practice Fill solved by Show me counts as not known and pays no card", async () => {
    const practice = practiceMode();
    await act(async () => void show(practice.mode));
    await later(121);
    await later(121);
    await waitFor(() => expect(showMe()).not.toBeNull());
    fireEvent.click(showMe() as HTMLElement);
    expect(practice.onWrong).toHaveBeenCalled();
    expect(practice.onAnswered).not.toHaveBeenCalled();
    expect(boxes().map((box) => box.value)).toEqual(["size", "7"]);
  });

  it("a solved Fill never offers Show me", async () => {
    await act(async () => void show());
    fireEvent.change(boxes()[0]!, { target: { value: "size" } });
    fireEvent.change(boxes()[1]!, { target: { value: "7" } });
    fireEvent.click(plank());
    await later(400);
    expect(showMe()).toBeNull();
  });
});
