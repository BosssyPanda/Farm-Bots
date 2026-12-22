import { act, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import IslandPage from "@/app/island/[id]/page";
import { KIT_COPY } from "@/components/screens/kit/copy";
import { recordRun, useSessionStore } from "@/lib/stores/session";
import { renderWithLiveKit } from "../lib/fixtureKitProvider";
import { realDone } from "../lib/kitReplies";
import { resetShellState, stubShellGlobals } from "../lib/shellEnv";

vi.mock("next/font/local", () => {
  const slugs: Readonly<Record<string, string>> = {
    "--font-display": "pixelify-sans",
    "--font-mono": "jetbrains-mono",
    "--font-fraunces": "fraunces",
    "--font-instrument-sans": "instrument-sans",
    "--font-fredoka": "fredoka",
  };
  return {
    default: (options: { readonly variable?: string }) => {
      const slug = slugs[options.variable ?? ""] ?? "font";
      return { className: `nf-${slug}`, variable: `nf-var-${slug}`, style: { fontFamily: slug } };
    },
  };
});
vi.mock("@/lib/audio/bus", () => ({ getAudioBus: () => ({ playSfx: () => undefined, unlock: async () => "running" }) }));
vi.mock("@/components/screens/worldStage", () => import("../lib/worldStageMock"));
vi.mock("@/components/world/islands/registry", () => import("../lib/registryMock"));
vi.mock("@/lib/ui/run/kit", async (importOriginal) => (await import("../lib/kitMock")).kitModule(importOriginal));
/** Monaco never downloads here: the clipboard keeps its static code and the textarea over it. */
vi.mock("@monaco-editor/react", () => ({ loader: { config: vi.fn(), init: vi.fn(() => new Promise(() => undefined)) } }));

const pageWith = (challenge: string) => ({ params: Promise.resolve({ id: "home-farm" }), searchParams: Promise.resolve({ challenge }) });
const boardOrNull = (): HTMLElement | null => screen.queryByRole("region", { name: KIT_COPY.boardTitle });

function board(): HTMLElement {
  const found = boardOrNull();
  if (found === null) throw new Error("the results board is not on the page");
  return found;
}

beforeEach(() => {
  stubShellGlobals();
});

afterEach(() => {
  vi.restoreAllMocks();
  resetShellState();
});

describe("the results board on /island/home-farm", () => {
  it("stands on a method challenge from the start, with the heading and the method line only", async () => {
    renderWithLiveKit(await IslandPage(pageWith("split-the-harvest")));
    expect(board()).toHaveTextContent(/^Visible testfullBaskets\(crops, basketSize\)$/);
  });

  it("follows the session's replies: backend's real not-yet reply shows its call, both values and NOT YET", async () => {
    renderWithLiveKit(await IslandPage(pageWith("split-the-harvest")));
    act(() => recordRun(realDone("splitStarter"), "home-farm"));
    const region = within(board());
    expect(region.getByText("fullBaskets(401, 1)")).toBeInTheDocument();
    expect(region.getByTestId("board-returned")).toHaveTextContent(/^0$/);
    expect(region.getByTestId("board-expected")).toHaveTextContent(/^401$/);
    expect(region.getByText(KIT_COPY.notYet)).toBeInTheDocument();
  });

  it("holds its verdict while Bossy acts the run out, and stamps it when he is done (design.md change 7)", async () => {
    renderWithLiveKit(await IslandPage(pageWith("split-the-harvest")));
    act(() => recordRun(realDone("splitStarter"), "home-farm"));
    act(() => useSessionStore.setState({ sessionPhase: "playing" }));
    expect(within(board()).queryByText(KIT_COPY.notYet)).toBeNull();
    expect(within(board()).getByTestId("board-returned")).toHaveTextContent(/^.$/);
    act(() => useSessionStore.setState({ sessionPhase: "editing" }));
    expect(within(board()).getByText(KIT_COPY.notYet)).toBeInTheDocument();
    expect(within(board()).getByTestId("board-returned")).toHaveTextContent(/^0$/);
  });

  it("has none where Bossy acts the run out", async () => {
    renderWithLiveKit(await IslandPage(pageWith("first-sprout")));
    expect(boardOrNull()).toBeNull();
  });
});
