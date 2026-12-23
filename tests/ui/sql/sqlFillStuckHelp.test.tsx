// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SqlLessonScreen } from "@/components/screens/sql/SqlScreens";
import { islandSql } from "@/lib/ui/sqlLessons";
import type { SqlLesson } from "@/lib/ui/sqlTypes";
import { createFixtureKit, type FixtureKit } from "@/lib/ui/run/kit";
import { handCardOn, resetHandedOn } from "@/lib/ui/explainCards";
import { stuckTiming } from "@/lib/ui/useStuck";
import { setMotionOverride } from "@/lib/stores/settings";
import { renderWithKit as render } from "../lib/fixtureKitProvider";
import { setTestKit } from "../lib/kitMock";
import { resetShellState, stubShellGlobals } from "../lib/shellEnv";

vi.mock("next/font/local", () => ({ default: (options: { readonly variable?: string }) => ({ className: "nf", variable: options.variable ?? "v", style: { fontFamily: "x" } }) }));
vi.mock("@/lib/audio/bus", () => ({ getAudioBus: () => ({ playSfx: () => undefined, unlock: async () => "running" }) }));
vi.mock("@/components/world/islands/registry", () => import("../lib/registryMock"));
vi.mock("@/lib/ui/run/kit", async (importOriginal) => (await import("../lib/kitMock")).kitModule(importOriginal));
vi.mock("@monaco-editor/react", () => ({ loader: { config: vi.fn(), init: vi.fn(() => new Promise(() => undefined)) } }));

/** The SQL engine's worker never answers here: the screen waits for its tables, and the help does not need them. */
class SilentWorker {
  onmessage: unknown = null;
  onerror: unknown = null;
  postMessage(): void {}
  terminate(): void {}
}

let kit: FixtureKit;
let clock = 1_800_000_000_000;
const STEP = "A3.1.1/fill";
const showMe = () => screen.queryByRole("button", { name: "Show me" });
const boxes = (): HTMLInputElement[] => screen.getAllByRole("textbox") as HTMLInputElement[];
async function later(seconds: number): Promise<void> {
  clock += seconds * 1000;
  await act(async () => new Promise((resolve) => setTimeout(resolve, 60)));
}

beforeEach(() => {
  vi.stubGlobal("Worker", SilentWorker);
  stubShellGlobals();
  setMotionOverride("reduce");
  kit = createFixtureKit({ delayMs: 0 });
  kit.saveStore.update((save) => ({ ...save, unlocks: { ...save.unlocks, islands: [...save.unlocks.islands, "archive-tower"] } }));
  setTestKit(kit);
  handCardOn("A3.1.1");
  clock = 1_800_000_000_000;
  stuckTiming.tickMs = 20;
  vi.spyOn(Date, "now").mockImplementation(() => clock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  stuckTiming.tickMs = 1000;
  vi.restoreAllMocks();
  resetHandedOn();
  resetShellState();
});

describe("Bossy helps by himself in a database Fill (owner order 2026-12-23)", () => {
  it("after 2 quiet minutes the first open blank's line shows, after 2 more Show me glows, and it writes the first accepted words for 1 XP", async () => {
    const lesson = (await islandSql("archive-tower")).lessons["A3.1.1"] as SqlLesson;
    await act(async () => void render(<SqlLessonScreen island={{ id: "archive-tower", name: "Archive Tower", order: 9 }} lesson={lesson} stepParam={STEP} onChallenge={() => undefined} challengeTitle="Archive" />));
    await waitFor(() => expect(boxes().length).toBeGreaterThan(1));
    await later(119);
    expect(document.querySelectorAll('[data-kind="bad"]')).toHaveLength(0);
    await later(2);
    await waitFor(() => expect(document.querySelectorAll('[data-kind="bad"]')).toHaveLength(1));
    expect(screen.getByText(/1 table has a row for each harvest/)).toBeTruthy();
    expect(showMe()).toBeNull();
    await later(121);
    await waitFor(() => expect(showMe()?.getAttribute("data-attention")).toBe("true"));
    fireEvent.click(showMe() as HTMLElement);
    expect(boxes().map((box) => box.value)).toEqual(["harvest", "patch_id"]);
    expect(showMe()).toBeNull();
    expect(kit.saveStore.getSnapshot().save?.steps.records[STEP]).toMatchObject({ done: true, answerShown: true, xpPaid: 1 });
  });
});
