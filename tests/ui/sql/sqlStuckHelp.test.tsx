// @vitest-environment jsdom
import { act, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SqlChallengeScreen } from "@/components/screens/sql/SqlScreens";
import { loadSqlIsland } from "@/lib/ui/sqlTask";
import { createFixtureKit } from "@/lib/ui/run/kit";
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

let clock = 1_800_000_000_000;
const hint = (): HTMLElement => screen.getByRole("button", { name: "Hint" });
/** Moves the clock on and lets the page's own timer see it. */
async function later(seconds: number): Promise<void> {
  clock += seconds * 1000;
  await act(async () => new Promise((resolve) => setTimeout(resolve, 60)));
}

/** The SQL engine's worker never answers here: the screen waits for its tables, and the help does not need them. */
class SilentWorker {
  onmessage: unknown = null;
  onerror: unknown = null;
  postMessage(): void {}
  terminate(): void {}
}

beforeEach(() => {
  vi.stubGlobal("Worker", SilentWorker);
  stubShellGlobals();
  setMotionOverride("reduce");
  const kit = createFixtureKit({ delayMs: 0 });
  // The island is open for the player who is on its page; a fresh fixture save has only the first one open.
  kit.saveStore.update((save) => ({ ...save, unlocks: { ...save.unlocks, islands: [...save.unlocks.islands, "archive-tower"] } }));
  setTestKit(kit);
  clock = 1_800_000_000_000;
  stuckTiming.tickMs = 20;
  vi.spyOn(Date, "now").mockImplementation(() => clock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  stuckTiming.tickMs = 1000;
  vi.restoreAllMocks();
  resetShellState();
});

describe("Bossy helps by himself on a database screen (owner pick 2026-12-23)", () => {
  it("opens each hint of a challenge after 2 quiet minutes, then Show me glows", async () => {
    const def = await loadSqlIsland("archive-tower");
    const challenge = def.concepts.flatMap((concept) => (concept.challenge === null ? [] : [{ challenge: concept.challenge, concept: concept.code }]))[0];
    if (challenge === undefined) throw new Error("archive-tower has no challenge");
    const total = challenge.challenge.hints.length;
    await act(async () => void render(<SqlChallengeScreen island={{ id: "archive-tower", name: "Archive Tower", order: 9 }} challenge={{ id: challenge.challenge.id, goal: challenge.challenge.goal } as never} onNext={null} onLesson={null} concept={challenge.concept} />));
    await waitFor(() => expect(hint()).toBeTruthy());
    expect(hint().getAttribute("aria-expanded")).toBe("false");
    await later(119);
    expect(hint().getAttribute("aria-expanded")).toBe("false");
    await later(2);
    await waitFor(() => expect(hint().getAttribute("aria-expanded")).toBe("true"));
    expect(screen.getByText(`Hint 1 of ${total}`)).toBeTruthy();
    for (let n = 2; n <= total; n++) {
      await later(121);
      await waitFor(() => expect(screen.getByText(`Hint ${n} of ${total}`)).toBeTruthy());
    }
    expect(screen.queryByRole("button", { name: "Show me" })).toBeNull();
    await later(121);
    await waitFor(() => expect(screen.getByRole("button", { name: "Show me" }).getAttribute("data-attention")).toBe("true"));
  });
});
