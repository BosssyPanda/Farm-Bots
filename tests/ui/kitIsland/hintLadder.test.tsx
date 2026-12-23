import { fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import IslandPage from "@/app/island/[id]/page";
import { detachPlayback } from "@/lib/stores/playback";
import { setMotionOverride } from "@/lib/stores/settings";
import { hintsOpened, resetHintLadders } from "@/lib/ui/kit/hintLadder";
import { kitChallenges } from "@/lib/ui/kitChallenges";
import { renderWithLiveKit } from "../lib/fixtureKitProvider";
import { resetShellState, stubShellGlobals } from "../lib/shellEnv";

vi.mock("next/font/local", () => ({ default: (options: { readonly variable?: string }) => ({ className: "nf", variable: options.variable ?? "v", style: { fontFamily: "x" } }) }));
vi.mock("@/lib/audio/bus", () => ({ getAudioBus: () => ({ playSfx: () => undefined, unlock: async () => "running" }) }));
vi.mock("@/components/screens/worldStage", () => import("../lib/worldStageMock"));
vi.mock("@/components/world/islands/registry", () => import("../lib/registryMock"));
vi.mock("@/lib/ui/run/kit", async (importOriginal) => (await import("../lib/kitMock")).kitModule(importOriginal));
vi.mock("@monaco-editor/react", () => ({ loader: { config: vi.fn(), init: vi.fn(() => new Promise(() => undefined)) } }));

const HOME = kitChallenges("home-farm");
const page = (query: Record<string, string>) => ({ params: Promise.resolve({ id: "home-farm" }), searchParams: Promise.resolve(query) });
const note = () => screen.getByRole("dialog", { name: "Hint", hidden: true });
const challenge = (id: string) => HOME.find((c) => c.id === id) as (typeof HOME)[number];

beforeEach(() => {
  stubShellGlobals();
  setMotionOverride("reduce");
});
afterEach(() => {
  detachPlayback();
  resetShellState();
  window.history.replaceState(null, "", "/");
});

describe("the hint ladder on a challenge's ticket (founder, 2026-12-22)", () => {
  it("opens on hint 1 of 3, adds the next hint under it with Next hint, and moves the focus to it", async () => {
    const first = challenge("first-sprout");
    renderWithLiveKit(await IslandPage(page({ challenge: "first-sprout" })));
    fireEvent.click(screen.getByRole("button", { name: "Hint" }));
    expect(within(note()).getAllByText(/^Hint \d of 3$/).map((node) => node.textContent)).toEqual(["Hint 1 of 3"]);
    expect(note()).toHaveTextContent(first.hints[0]);
    expect(note()).not.toHaveTextContent(first.hints[1]);
    fireEvent.click(within(note()).getByRole("button", { name: "Next hint" }));
    expect(within(note()).getAllByText(/^Hint \d of 3$/).map((node) => node.textContent)).toEqual(["Hint 1 of 3", "Hint 2 of 3"]);
    expect(within(note()).getByRole("group", { name: new RegExp(`^Hint 2 of 3\\. `) })).toHaveFocus();
    fireEvent.click(within(note()).getByRole("button", { name: "Next hint" }));
    expect(note()).toHaveTextContent("Hint 3 of 3");
    expect(within(note()).queryByRole("button", { name: "Next hint" })).toBeNull();
    expect(hintsOpened("first-sprout")).toBe(3);
  });

  it("H toggles the note and Escape closes it, with the opened hints kept", async () => {
    renderWithLiveKit(await IslandPage(page({ challenge: "first-sprout" })));
    const button = screen.getByRole("button", { name: "Hint" });
    // With the code in view an h is typed into it (owner pick 2026-12-24); with the paper folded away it is the shortcut.
    fireEvent.click(screen.getByRole("button", { name: "Fold code card" }));
    fireEvent.keyDown(document.body, { key: "h" });
    expect(button).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(within(note()).getByRole("button", { name: "Next hint" }));
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    fireEvent.keyDown(document.body, { key: "h" });
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(note()).toHaveTextContent("Hint 2 of 3");
  });

  it("keeps the opened hints per challenge while the page is open, and a reload starts over", async () => {
    const view = renderWithLiveKit(await IslandPage(page({ challenge: "first-sprout" })));
    fireEvent.click(screen.getByRole("button", { name: "Hint" }));
    fireEvent.click(within(note()).getByRole("button", { name: "Next hint" }));
    view.unmount();
    renderWithLiveKit(await IslandPage(page({ challenge: "first-sprout" })));
    fireEvent.click(screen.getByRole("button", { name: "Hint" }));
    expect(note()).toHaveTextContent("Hint 2 of 3");
    expect(hintsOpened("store-the-reading")).toBe(1);
    resetHintLadders();
    expect(hintsOpened("first-sprout")).toBe(1);
  });

  it("the challenge's hint 3 keeps its line breaks", async () => {
    const withCode = HOME.find((c) => c.hints[2].includes("\n"));
    expect(withCode).toBeDefined();
    renderWithLiveKit(await IslandPage(page({ challenge: withCode?.id ?? "" })));
    fireEvent.click(screen.getByRole("button", { name: "Hint" }));
    fireEvent.click(within(note()).getByRole("button", { name: "Next hint" }));
    fireEvent.click(within(note()).getByRole("button", { name: "Next hint" }));
    const code = [...note().querySelectorAll("p")].find((p) => p.textContent === withCode?.hints[2]);
    expect(code).toBeDefined();
    expect(code?.className).toContain("hint-code");
  });
});
