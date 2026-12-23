import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TitleScreen } from "@/components/screens/title/TitleScreen";
import { DROP_GIVE_UP_MS, dropWanted, markDropped, resetDropForTests } from "@/components/screens/title/titleDrop";
import { resetShellState, stubShellGlobals } from "./lib/shellEnv";

const motion = vi.hoisted(() => ({ policy: "full" as "full" | "reduce" }));
vi.mock("@/components/screens/basics/loadStage", () => ({ loadBasicsStage: async () => undefined }));
vi.mock("@/lib/ui/motionPolicy", () => ({ useMotionPolicy: () => motion.policy }));
vi.mock("@/lib/audio/bus", () => ({ getAudioBus: () => ({ playSfx: () => undefined, unlock: async () => "running" }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ prefetch: () => undefined, push: () => undefined }), usePathname: () => "/title" }));
vi.mock("next/font/local", () => ({ default: (options: { readonly variable?: string }) => ({ className: "nf", variable: options.variable ?? "v", style: { fontFamily: "x" } }) }));

const stage = (container: HTMLElement): Element | null => container.querySelector("[data-drop]");

beforeEach(() => {
  stubShellGlobals();
  vi.useFakeTimers();
  motion.policy = "full";
  resetDropForTests();
  // The 3D scene never starts here (a picture that never decodes), which is the "late" case.
  Object.defineProperty(HTMLImageElement.prototype, "decode", { configurable: true, value: () => new Promise(() => undefined) });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  resetShellState();
});

describe("the title's name falls in once per page load", () => {
  it("both pictures are on the page, the name is the page's, and the fall is wanted on the first visit", () => {
    const { container } = render(<TitleScreen play="Play" settings="Settings" />);
    expect(stage(container)).toHaveAttribute("data-drop", "auto");
    expect(container.querySelectorAll("img")).toHaveLength(2);
  });

  it("stands still with the name with motion turned down", () => {
    motion.policy = "reduce";
    const { container } = render(<TitleScreen play="Play" settings="Settings" />);
    expect(stage(container)).toHaveAttribute("data-drop", "off");
  });

  it("stands still with the name when the 3D has not started after 4 s", () => {
    const { container } = render(<TitleScreen play="Play" settings="Settings" />);
    act(() => {
      vi.advanceTimersByTime(DROP_GIVE_UP_MS + 10);
    });
    expect(stage(container)).toHaveAttribute("data-drop", "off");
  });

  it("only falls once: coming back to the title inside the game the name just stands there", () => {
    markDropped();
    const { container } = render(<TitleScreen play="Play" settings="Settings" />);
    expect(stage(container)).toHaveAttribute("data-drop", "off");
  });

  it("decides from facts: full motion, 1024 px or wider, first time, not late", () => {
    expect(dropWanted({ policy: "full", width: 1440, late: false })).toBe(true);
    expect(dropWanted({ policy: "reduce", width: 1440, late: false })).toBe(false);
    expect(dropWanted({ policy: "full", width: 1023, late: false })).toBe(false);
    expect(dropWanted({ policy: "full", width: 1440, late: true })).toBe(false);
    markDropped();
    expect(dropWanted({ policy: "full", width: 1440, late: false })).toBe(false);
  });
});
