import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderWithKit as render } from "../lib/fixtureKitProvider";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DevIslandPage from "@/app/dev/island/[id]/page";
import { KIT_COPY } from "@/components/screens/kit/copy";
import { KIT_ISLAND_COPY } from "@/components/screens/kitIsland/copy";
import { endedOnLastFrame } from "@/components/screens/kitIsland/useKitRun";
import { selectCameraRequest, selectWorldInsets, useCockpitStore } from "@/lib/stores/cockpit";
import { detachPlayback, usePlaybackStore } from "@/lib/stores/playback";
import { markRunShown } from "@/lib/stores/runShown";
import { selectSessionPhase, useSessionStore } from "@/lib/stores/session";
import { selectMuted, setMotionOverride, useSettingsStore } from "@/lib/stores/settings";
import { getFixtureKit } from "@/lib/ui/run/kit";
import { SKY_START, setCycle, useSkyStore } from "@/lib/stores/sky";
import { FakeResizeObserver } from "../lib/fakeResizeObserver";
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
/** Monaco never downloads here: the clipboard keeps its static code. */
vi.mock("@monaco-editor/react", () => ({ loader: { config: vi.fn(), init: vi.fn(() => new Promise(() => undefined)) } }));

/** kit.css: the open card is 416 px wide, the folded tab 48. */
const CARD_PX = 416;
const TAB_PX = 48;

const props = { params: Promise.resolve({ id: "home-farm" }), searchParams: Promise.resolve({}) };
const insets = () => selectWorldInsets(useCockpitStore.getState());
const phase = () => selectSessionPhase(useSessionStore.getState());
const clipboard = () => screen.getByRole("complementary", { name: "Strategy.java" });

beforeEach(() => {
  stubShellGlobals();
  setMotionOverride("reduce");
});

afterEach(() => {
  vi.restoreAllMocks();
  detachPlayback();
  resetShellState();
});

/** The layout widths the browser would give the card and the tab. */
function stubClipboardWidths(): void {
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function width(this: HTMLElement) {
    const part = this.getAttribute("data-kit-part");
    return part === "card" ? CARD_PX : part === "cardTab" ? TAB_PX : 0;
  });
}

/** The replay clock plays to the last of five frames and stops there by itself. */
function endReplay(): void {
  act(() => {
    usePlaybackStore.setState({ playing: true, cause: "clock", frameIndex: 3, frameCount: 5 });
    usePlaybackStore.setState({ playing: false, cause: "clock", frameIndex: 4, frameCount: 5 });
    // The island host says the stage has shown the run (lib/stores/runShown.ts).
    markRunShown(usePlaybackStore.getState().target);
  });
}

describe("the island kit screen on /dev/island/home-farm", () => {
  it("tells the camera what the clipboard covers, open and folded, and nothing once it goes", async () => {
    stubClipboardWidths();
    const { unmount } = render(await DevIslandPage(props));
    act(() => FakeResizeObserver.of(clipboard()).resize(CARD_PX, 600));
    expect(insets()).toEqual({ top: 0, right: CARD_PX + 16 + 8, bottom: 0, left: 0 });
    fireEvent.click(within(clipboard()).getByRole("button", { name: KIT_COPY.foldLabel }));
    expect(insets()).toEqual({ top: 0, right: TAB_PX + 16, bottom: 0, left: 0 });
    unmount();
    expect(insets()).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
  });

  it("sends Tour and Reset view to the camera, and R resets it too", async () => {
    render(await DevIslandPage(props));
    // A challenge that opens asks the camera for the field close-up (request 1); the kit's own requests follow it.
    expect(selectCameraRequest(useCockpitStore.getState())).toEqual({ kind: "field", id: 1 });
    fireEvent.click(screen.getByRole("button", { name: KIT_COPY.tour }));
    expect(selectCameraRequest(useCockpitStore.getState())).toEqual({ kind: "tour", id: 2 });
    fireEvent.click(screen.getByRole("button", { name: KIT_COPY.resetView }));
    expect(selectCameraRequest(useCockpitStore.getState())).toEqual({ kind: "reset", id: 3 });
    // With the code in view a letter goes into it (owner pick 2026-12-24); with the paper folded away it is the shortcut.
    fireEvent.click(screen.getByRole("button", { name: KIT_COPY.foldLabel }));
    fireEvent.keyDown(document.body, { key: "r" });
    expect(selectCameraRequest(useCockpitStore.getState())).toEqual({ kind: "reset", id: 4 });
  });

  it("picking a time in the Sky popover stops the day cycle, as the sample does", async () => {
    try {
      setCycle(true);
      render(await DevIslandPage(props));
      fireEvent.click(screen.getByRole("button", { name: "Sky" }));
      fireEvent.click(screen.getByRole("radio", { name: "Night" }));
      expect(useSkyStore.getState()).toMatchObject({ time: "night", cycle: false });
      expect(screen.getByRole("switch", { name: "Day cycle" })).toHaveAttribute("aria-checked", "false");
    } finally {
      useSkyStore.setState(SKY_START);
    }
  });

  it("mutes the game from the sound plate and with M", async () => {
    render(await DevIslandPage(props));
    fireEvent.click(screen.getByRole("button", { name: KIT_COPY.muteLabel }));
    expect(selectMuted(useSettingsStore.getState())).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: KIT_COPY.foldLabel }));
    fireEvent.keyDown(document.body, { key: "m" });
    expect(selectMuted(useSettingsStore.getState())).toBe(false);
  });

  it("runs the objective, replays it, shows the results on a pass, and Close returns to Ready", async () => {
    render(await DevIslandPage(props));
    const run = screen.getByRole("button", { name: KIT_COPY.run });
    await waitFor(() => expect(run).toHaveAttribute("aria-disabled", "false"));
    fireEvent.click(run);
    await waitFor(() => expect(phase()).toBe("playing"));
    expect(within(clipboard()).getByRole("status")).toHaveTextContent(KIT_ISLAND_COPY.statusRunning);
    endReplay();
    expect(phase()).toBe("result");
    const results = screen.getByRole("dialog", { name: KIT_COPY.resultsTitle });
    expect(results).not.toHaveAttribute("inert");
    expect(within(results).getByText(KIT_ISLAND_COPY.linesOfCode)).toBeInTheDocument();
    expect(within(clipboard()).getByRole("status")).toHaveTextContent(KIT_ISLAND_COPY.statusPassed);
    fireEvent.click(within(results).getByRole("button", { name: KIT_COPY.close }));
    expect(phase()).toBe("editing");
    expect(within(clipboard()).getByRole("status")).toHaveTextContent(KIT_ISLAND_COPY.statusReady);
  });
});

describe("the island kit screen's code before the editor has loaded", () => {
  it("takes typing at once, and Mod+Enter runs exactly what is in the code at that moment", async () => {
    render(await DevIslandPage(props));
    const run = screen.getByRole("button", { name: KIT_COPY.run });
    await waitFor(() => expect(run).toHaveAttribute("aria-disabled", "false"));
    // Monaco never loads in this file: the textarea over the coloured code is the code.
    const code = within(clipboard()).getByRole("textbox", { name: `Strategy.java ${KIT_ISLAND_COPY.editorLabel}` });
    if (!(code instanceof HTMLTextAreaElement)) throw new Error("the code is not a textarea before the editor loads");
    act(() => code.focus());
    const typed = `${code.value}// typed before the editor loaded\n`;
    fireEvent.change(code, { target: { value: typed } });
    fireEvent.keyDown(code, { key: "Enter", ctrlKey: true });
    await waitFor(() => expect(phase()).toBe("playing"));
    const state = getFixtureKit().controller.getState();
    const sent = state.phase === "done" ? state.submission.files.find((file) => file.name === "Strategy.java")?.content : null;
    expect(sent).toBe(typed);
  });
});

describe("endedOnLastFrame: only the clock stopping on the last frame ends a replay", () => {
  const at = (frameIndex: number, playing: boolean, cause: "clock" | "user") => ({ frameIndex, frameCount: 5, playing, speed: 1 as const, cause });

  it("ends on the clock's stop at the last frame, not on a pause, a seek or a stop before the end", () => {
    expect(endedOnLastFrame(at(4, false, "clock"), at(3, true, "clock"))).toBe(true);
    expect(endedOnLastFrame(at(4, false, "user"), at(4, true, "clock"))).toBe(false);
    expect(endedOnLastFrame(at(2, false, "clock"), at(2, true, "clock"))).toBe(false);
    expect(endedOnLastFrame(at(4, false, "clock"), at(4, false, "clock"))).toBe(false);
  });
});
