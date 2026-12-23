// @vitest-environment jsdom
import { act, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LessonStepScreen } from "@/components/screens/lesson/LessonStepScreen";
import { completeStep } from "@/lib/game/steps";
import { islandLessons } from "@/lib/ui/islandLessons";
import type { Lesson } from "@/lib/ui/lessonSteps";
import { createFixtureKit, type FixtureKit } from "@/lib/ui/run/kit";
import { SignsRow } from "@/components/screens/kit/SignsRow";
import { insertSign, registerSignsEditor, resetSignsTarget } from "@/lib/ui/signsTarget";
import { setMotionOverride } from "@/lib/stores/settings";
import { renderWithKit as render } from "../lib/fixtureKitProvider";
import { setTestKit } from "../lib/kitMock";
import { resetShellState, stubShellGlobals } from "../lib/shellEnv";

vi.mock("next/font/local", () => ({ default: (options: { readonly variable?: string }) => ({ className: "nf", variable: options.variable ?? "v", style: { fontFamily: "x" } }) }));
vi.mock("@/lib/audio/bus", () => ({ getAudioBus: () => ({ playSfx: () => undefined, unlock: async () => "running" }) }));
vi.mock("@/components/world/islands/registry", () => import("../lib/registryMock"));
vi.mock("@/lib/ui/run/kit", async (importOriginal) => (await import("../lib/kitMock")).kitModule(importOriginal));
vi.mock("@monaco-editor/react", () => ({ loader: { config: vi.fn(), init: vi.fn(() => new Promise(() => undefined)) } }));

const HOME_FARM = await islandLessons("home-farm");
const lessonOf = (concept: string): Lesson => HOME_FARM[concept] as Lesson;
/** A Tweak that asks for another word: no sign to type. */
const TWEAK = "B2.3.1/tweak";
const CALL = { start: "", finished: "f(x);" } as const;
const WRITE = "B1.1.1/write";

let kit: FixtureKit;
function show(stepId: string) {
  return render(<LessonStepScreen island={{ id: "home-farm", name: "Home Farm", order: 1 }} lesson={lessonOf(stepId.split("/")[0]!)} stepParam={stepId} onChallenge={() => undefined} challengeTitle="First Sprout" />);
}
const toolbar = () => screen.queryByRole("toolbar", { name: "Signs" });
const key = (name: string) => screen.getByRole("button", { name });

beforeEach(() => {
  stubShellGlobals();
  setMotionOverride("reduce");
  kit = createFixtureKit({ delayMs: 0 });
  setTestKit(kit);
  resetSignsTarget();
});
afterEach(() => {
  resetShellState();
  resetSignsTarget();
});

describe("the row of code signs (owner pick 2026-12-23)", () => {
  it("is a toolbar named Signs with 1 tab stop, spoken names, and arrow keys that move between the keys", async () => {
    await act(async () => void show(WRITE));
    const bar = toolbar() as HTMLElement;
    expect(bar).toBeTruthy();
    const buttons = [...bar.querySelectorAll("button")];
    expect(buttons.filter((button) => button.tabIndex === 0)).toHaveLength(1);
    expect(key("semicolon")).toBeTruthy();
    expect(key("opening round bracket")).toBeTruthy();
    const first = buttons[0] as HTMLElement;
    first.focus();
    fireEvent.keyDown(bar, { key: "ArrowRight" });
    expect(document.activeElement).toBe(buttons[1]);
    expect(buttons[1]?.tabIndex).toBe(0);
    expect(buttons[0]?.tabIndex).toBe(-1);
  });

  it("a click types the sign at the cursor of the Write step's plain field and the focus stays there", async () => {
    await act(async () => void show(WRITE));
    const field = screen.getByRole("textbox", { name: /code/ }) as HTMLTextAreaElement | HTMLInputElement;
    field.focus();
    field.setSelectionRange(field.value.length, field.value.length);
    const before = field.value;
    fireEvent.click(key("semicolon"));
    expect((screen.getByRole("textbox", { name: /code/ }) as HTMLTextAreaElement).value).toBe(`${before};`);
    expect(document.activeElement).toBe(field);
  });

  it("a Fill step gets the signs a blank asks for and a click types into the blank that was used last", async () => {
    await act(async () => void show("B2.3.2/fill"));
    const blanks = screen.getAllByRole("textbox") as HTMLInputElement[];
    expect(key("and")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "remainder" })).toBeNull();
    blanks[1]!.focus();
    fireEvent.click(key("less than"));
    expect((screen.getAllByRole("textbox") as HTMLInputElement[])[1]!.value).toBe("<");
    expect((screen.getAllByRole("textbox") as HTMLInputElement[])[0]!.value).toBe("");
    expect(document.activeElement).toBe(blanks[1]);
  });

  it("is there again when a finished step is opened once more, as in practice", async () => {
    act(() =>
      kit.saveStore.update((save) => {
        const outcome = completeStep(save, { stepId: WRITE, kind: "write", solvedOnTry: 1, answerShown: false }, Date.now(), 0);
        if (!outcome.ok) throw new Error(JSON.stringify(outcome.error));
        return outcome.value.save;
      }),
    );
    await act(async () => void show(WRITE));
    expect(toolbar()).toBeTruthy();
  });

  it("is not on a Watch or a Predict step", async () => {
    await act(async () => void show("B1.1.1/predict"));
    expect(toolbar()).toBeNull();
  });

  it("is not on a step that asks for no sign: a Fill with words, a Tweak with another word", async () => {
    const { unmount } = show("B2.3.1/fill");
    await act(async () => undefined);
    expect(toolbar()).toBeNull();
    unmount();
    await act(async () => void show(TWEAK));
    expect(toolbar()).toBeNull();
  });

  it("a press does not take the focus: the pointer press is cancelled", async () => {
    await act(async () => void show(WRITE));
    const press = new MouseEvent("pointerdown", { bubbles: true, cancelable: true });
    key("semicolon").dispatchEvent(press);
    expect(press.defaultPrevented).toBe(true);
  });
});

describe("where a sign goes: the editor", () => {
  it("goes to the live editor like a typed key, and the editor keeps the focus", () => {
    const typed: string[] = [];
    const focused: string[] = [];
    document.body.innerHTML = '<div data-kit-editor=""><textarea id="m"></textarea></div>';
    registerSignsEditor({ insert: (text) => typed.push(text), focus: () => focused.push("yes"), writable: () => true });
    (document.getElementById("m") as HTMLTextAreaElement).focus();
    render(<SignsRow task={CALL} language="java" />);
    (document.getElementById("m") as HTMLTextAreaElement).focus();
    expect(insertSign("{")).toBe(true);
    expect(typed).toEqual(["{"]);
    expect(focused).toEqual(["yes"]);
  });
});
