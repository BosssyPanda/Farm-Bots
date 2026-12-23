// @vitest-environment jsdom
// Letters typed beside the code go into it while there is something to write (owner pick "Letters go into the code", 2026-12-24).
import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LessonStepScreen } from "@/components/screens/lesson/LessonStepScreen";
import { useFlyIn } from "@/lib/stores/flyIn";
import { setMotionOverride, useSettingsStore } from "@/lib/stores/settings";
import { useWords } from "@/lib/stores/words";
import { islandLessons } from "@/lib/ui/islandLessons";
import type { Lesson } from "@/lib/ui/lessonSteps";
import { createFixtureKit } from "@/lib/ui/run/kit";
import { registerSignsEditor, resetSignsTarget } from "@/lib/ui/signsTarget";
import { renderWithKit as render } from "../lib/fixtureKitProvider";
import { setTestKit } from "../lib/kitMock";
import { resetShellState, stubShellGlobals } from "../lib/shellEnv";

vi.mock("next/font/local", () => ({ default: (options: { readonly variable?: string }) => ({ className: "nf", variable: options.variable ?? "v", style: { fontFamily: "x" } }) }));
vi.mock("@/lib/audio/bus", () => ({ getAudioBus: () => ({ playSfx: () => undefined, unlock: async () => "running" }) }));
vi.mock("@/components/world/islands/registry", () => import("../lib/registryMock"));
vi.mock("@/lib/ui/run/kit", async (importOriginal) => (await import("../lib/kitMock")).kitModule(importOriginal));
vi.mock("@monaco-editor/react", () => ({ loader: { config: vi.fn(), init: vi.fn(() => new Promise(() => undefined)) } }));

const HOME_FARM = await islandLessons("home-farm");
const show = async (stepId: string): Promise<void> => {
  await act(async () => void render(<LessonStepScreen island={{ id: "home-farm", name: "Home Farm", order: 1 }} lesson={HOME_FARM[stepId.split("/")[0]!] as Lesson} stepParam={stepId} challengeTitle="First Sprout" onChallenge={() => undefined} />));
};
const field = (): HTMLTextAreaElement => screen.getByRole("textbox", { name: "Strategy.java code" }) as HTMLTextAreaElement;
const muted = (): boolean => useSettingsStore.getState().muted;
/** The player clicked beside the code, then types. */
const beside = (keys: string): void => {
  act(() => (document.activeElement as HTMLElement | null)?.blur());
  for (const key of keys) fireEvent.keyDown(document.activeElement ?? document.body, { key });
};

beforeEach(() => {
  stubShellGlobals();
  setMotionOverride("reduce");
  setTestKit(createFixtureKit({ delayMs: 0 }));
  resetSignsTarget();
});
afterEach(() => {
  resetShellState();
  resetSignsTarget();
  useWords.setState({ open: false });
  useFlyIn.setState({ sign: null });
});

describe("a letter pressed beside the code", () => {
  it("goes into the player's line, at the cursor, and the cursor is back in the code; no shortcut fires", async () => {
    await show("B1.1.1/write");
    const was = muted();
    beside("m");
    expect(field().value).toBe("        m");
    expect(field()).toHaveFocus();
    expect(muted()).toBe(was);
  });

  it("stays with the open menu when the player is in it", async () => {
    await show("B1.1.1/write");
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    const line = within(screen.getByRole("dialog", { name: "Menu" })).getAllByRole("link")[0]!;
    act(() => line.focus());
    fireEvent.keyDown(line, { key: "x" });
    expect(field().value).toBe("        ");
  });

  it("goes on in the blank the player was typing in, not in the first one", async () => {
    await show("B2.3.1/fill");
    const [, second] = screen.getAllByRole("textbox") as [HTMLInputElement, HTMLInputElement];
    act(() => second.focus());
    fireEvent.change(second, { target: { value: "CAR" } });
    second.setSelectionRange(3, 3);
    beside("R");
    expect(second.value).toBe("CARR");
    expect(second).toHaveFocus();
  });

  it("never goes into code that lies under a card or is folded away", async () => {
    await show("B1.1.1/write");
    fireEvent.click(screen.getByRole("button", { name: "Lesson" }));
    const under = document.querySelector<HTMLTextAreaElement>("[data-kit-editor] textarea")!;
    expect(under.closest("[hidden]")).not.toBeNull();
    const was = muted();
    beside("m");
    expect(under.value).toBe("        ");
    expect(muted()).toBe(!was);
    fireEvent.click(screen.getByRole("button", { name: "Got it" }));
    beside("x");
    expect(field().value).toBe("        x");
    fireEvent.click(screen.getByRole("button", { name: "Fold code card" }));
    const now = muted();
    beside("m");
    expect(muted()).toBe(!now);
  });

  it("stays a shortcut where nothing can be written: a Predict step, a live editor that is read only", async () => {
    await show("B2.3.1/predict");
    const was = muted();
    beside("m");
    expect(muted()).toBe(!was);
    beside("m");
    const insert = vi.fn();
    registerSignsEditor({ insert, focus: () => undefined, writable: () => false });
    beside("m");
    expect(insert).not.toHaveBeenCalled();
    expect(muted()).toBe(!was);
  });

  it("goes into the live editor, but not under the Java words paper or Bossy's sign, nor with Cmd or Ctrl held", async () => {
    await show("B2.3.1/predict");
    const insert = vi.fn();
    registerSignsEditor({ insert, focus: () => undefined, writable: () => true });
    const editor = document.createElement("div");
    editor.setAttribute("data-kit-editor", "");
    editor.append(document.createElement("textarea"));
    document.body.append(editor);
    beside("d");
    beside("(");
    expect(insert.mock.calls.map(([text]) => text as string)).toEqual(["d", "("]);
    act(() => (document.activeElement as HTMLElement | null)?.blur());
    fireEvent.keyDown(document.body, { key: "c", metaKey: true });
    fireEvent.keyDown(document.body, { key: " " });
    act(() => useWords.setState({ open: true }));
    beside("x");
    act(() => useWords.setState({ open: false }));
    act(() => useFlyIn.setState({ sign: { headline: "h", detail: "d", also: [], model: null } }));
    beside("x");
    expect(insert).toHaveBeenCalledTimes(2);
    editor.remove();
  });
});
