import { fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import IslandPage from "@/app/island/[id]/page";
import { detachPlayback } from "@/lib/stores/playback";
import { setMotionOverride } from "@/lib/stores/settings";
import { markIntroSeen } from "@/lib/ui/islandIntro";
import { renderWithLiveKit } from "../lib/fixtureKitProvider";
import { resetShellState, stubShellGlobals } from "../lib/shellEnv";

vi.mock("next/font/local", () => ({ default: (options: { readonly variable?: string }) => ({ className: "nf", variable: options.variable ?? "v", style: { fontFamily: "x" } }) }));
vi.mock("@/lib/audio/bus", () => ({ getAudioBus: () => ({ playSfx: () => undefined, unlock: async () => "running" }) }));
vi.mock("@/components/screens/worldStage", () => import("../lib/worldStageMock"));
vi.mock("@/components/world/islands/registry", () => import("../lib/registryMock"));
vi.mock("@/lib/ui/run/kit", async (importOriginal) => (await import("../lib/kitMock")).kitModule(importOriginal));
vi.mock("@monaco-editor/react", () => ({ loader: { config: vi.fn(), init: vi.fn(() => new Promise(() => undefined)) } }));

const page = (query: Record<string, string>) => ({ params: Promise.resolve({ id: "archive-tower" }), searchParams: Promise.resolve(query) });

/** The database runs in a Worker, which jsdom lacks: a silent one that never answers (these tests only look at the card). */
class IdleWorker {
  onmessage: unknown = null;
  onerror: unknown = null;
  postMessage(): void {}
  terminate(): void {}
  addEventListener(): void {}
  removeEventListener(): void {}
}

beforeEach(() => {
  vi.stubGlobal("Worker", IdleWorker);
  stubShellGlobals();
  setMotionOverride("reduce");
  markIntroSeen("archive-tower");
});
afterEach(() => {
  vi.unstubAllGlobals();
  detachPlayback();
  resetShellState();
  window.history.replaceState(null, "", "/");
});

describe("the lesson card of a database screen has the long-text tabs", () => {
  it("a database challenge shows Full lesson and Full task", async () => {
    renderWithLiveKit(await IslandPage(page({ challenge: "harvest-report" })));
    fireEvent.click(await screen.findByRole("button", { name: "Lesson" }));
    expect(await screen.findByRole("tab", { name: "Full lesson" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Full task" })).toBeInTheDocument();
  });

  it("a database lesson step shows Full lesson and no Full task", async () => {
    renderWithLiveKit(await IslandPage(page({ step: "A3.3.2/watch" })));
    expect(await screen.findByRole("tab", { name: "Full lesson" })).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Full task" })).toBeNull();
  });
});
