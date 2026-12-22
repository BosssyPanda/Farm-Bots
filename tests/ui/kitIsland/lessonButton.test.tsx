import { fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DevIslandPage from "@/app/dev/island/[id]/page";
import IslandPage from "@/app/island/[id]/page";
import { goalName } from "@/components/screens/kit/copy";
import { detachPlayback } from "@/lib/stores/playback";
import { setMotionOverride } from "@/lib/stores/settings";
import { markIntroSeen } from "@/lib/ui/islandIntro";
import { kitChallenges } from "@/lib/ui/kitChallenges";
import { renderWithKit, renderWithLiveKit } from "../lib/fixtureKitProvider";
import { resetShellState, stubShellGlobals } from "../lib/shellEnv";

vi.mock("next/font/local", () => ({ default: (options: { readonly variable?: string }) => ({ className: "nf", variable: options.variable ?? "v", style: { fontFamily: "x" } }) }));
vi.mock("@/lib/audio/bus", () => ({ getAudioBus: () => ({ playSfx: () => undefined, unlock: async () => "running" }) }));
vi.mock("@/components/screens/worldStage", () => import("../lib/worldStageMock"));
vi.mock("@/components/world/islands/registry", () => import("../lib/registryMock"));
vi.mock("@/lib/ui/run/kit", async (importOriginal) => (await import("../lib/kitMock")).kitModule(importOriginal));
vi.mock("@monaco-editor/react", () => ({ loader: { config: vi.fn(), init: vi.fn(() => new Promise(() => undefined)) } }));

const HOME = kitChallenges("home-farm");
const FIRST = HOME.find((c) => c.id === "first-sprout") as (typeof HOME)[number];
const page = (query: Record<string, string>) => ({ params: Promise.resolve({ id: "home-farm" }), searchParams: Promise.resolve(query) });
const clipboard = () => screen.getByRole("complementary", { name: "Strategy.java" });

beforeEach(() => {
  stubShellGlobals();
  setMotionOverride("reduce");
  markIntroSeen("home-farm");
});
afterEach(() => {
  detachPlayback();
  resetShellState();
  window.history.replaceState(null, "", "/");
});

describe("the Lesson and Challenge mini buttons (founder, 2026-12-22)", () => {
  it("a challenge whose concept has a lesson shows Lesson beside Hint", async () => {
    renderWithLiveKit(await IslandPage(page({ challenge: "first-sprout" })));
    const sign = screen.getByRole("group", { name: goalName(FIRST.goal) });
    const labels = within(sign).getAllByRole("button").filter((button) => button.closest('[data-kit-part="hintNote"]') === null).map((button) => button.textContent);
    expect(labels).toEqual(["Hint", "Lesson"]);
  });

  it("where there are no lessons Lesson opens the topic's card, with no All steps button on it", async () => {
    renderWithKit(await DevIslandPage({ params: Promise.resolve({ id: "home-farm" }), searchParams: Promise.resolve({}) }));
    fireEvent.click(screen.getByRole("button", { name: "Lesson" }));
    expect(screen.getByRole("tab", { name: "Lines run in order" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "All steps" })).toBeNull();
  });

  it("Lesson opens the topic's card over the code, and Got it brings the player's code back unchanged", async () => {
    renderWithLiveKit(await IslandPage(page({ challenge: "first-sprout" })));
    const mine = "drone.plant(Crop.WHEAT); // mine\n";
    fireEvent.change(within(clipboard()).getByRole("textbox"), { target: { value: mine } });
    fireEvent.click(screen.getByRole("button", { name: "Lesson" }));
    expect(screen.getByRole("tab", { name: "Lines run in order" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Got it" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Got it" }));
    expect(screen.queryByText("Lines run in order")).toBeNull();
    expect(within(clipboard()).getByRole("textbox")).toHaveValue(mine);
  });

  it("All steps on the card opens the concept's whole lesson with a Challenge button, and Challenge returns with the player's code kept", async () => {
    renderWithLiveKit(await IslandPage(page({ challenge: "first-sprout" })));
    const mine = "drone.plant(Crop.WHEAT); // mine\n";
    fireEvent.change(within(clipboard()).getByRole("textbox"), { target: { value: mine } });
    fireEvent.click(screen.getByRole("button", { name: "Lesson" }));
    fireEvent.click(screen.getByRole("button", { name: "All steps" }));
    expect(document.querySelector("[data-lesson-step]")).not.toBeNull();
    expect(document.querySelector('[data-lesson-step]')?.getAttribute("data-lesson-step")).toMatch(/^B2\.3\.1\//);
    expect(screen.queryByText("Lines run in order")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Challenge" }));
    expect(document.querySelector("[data-lesson-step]")).toBeNull();
    expect(screen.getByRole("group", { name: goalName(FIRST.goal) })).toBeInTheDocument();
    expect(within(clipboard()).getByRole("textbox")).toHaveValue(mine);
  });

  it("a lesson the player reached any other way has no Challenge mini button", async () => {
    renderWithLiveKit(await IslandPage({ params: Promise.resolve({ id: "home-farm" }), searchParams: Promise.resolve({ step: "B2.3.1/watch" }) }));
    expect(document.querySelector("[data-lesson-step]")).not.toBeNull();
    expect(screen.queryByRole("button", { name: "Challenge" })).toBeNull();
  });
});
