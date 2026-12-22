import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as motion from "@/components/screens/kit/kitMotion";
import { bezierAt, valuesAt } from "@/components/screens/kit/kitMotion";
import { KitScreen, type KitScreenProps } from "@/components/screens/kit/KitScreen";
import { ResultsSheet, parseValue } from "@/components/screens/kit/ResultsSheet";
import { RunPlank } from "@/components/screens/kit/RunPlank";
import { LevelSign } from "@/components/screens/kit/Signs";

vi.mock("@/components/screens/kit/kitMotion", async (original) => ({
  ...(await original<typeof import("@/components/screens/kit/kitMotion")>()),
  playFrames: vi.fn(() => () => undefined),
  pop: vi.fn(() => () => undefined),
}));

const playFrames = vi.mocked(motion.playFrames);
const pop = vi.mocked(motion.pop);

beforeEach(() => {
  playFrames.mockClear();
  pop.mockClear();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("kitMotion", () => {
  it("evaluates CSS cubic-bezier easings", () => {
    expect(bezierAt([0.22, 1, 0.36, 1], 0)).toBeCloseTo(0, 5);
    expect(bezierAt([0.22, 1, 0.36, 1], 1)).toBeCloseTo(1, 5);
    expect(bezierAt([0.22, 1, 0.36, 1], 0.5)).toBeGreaterThan(0.9);
    expect(bezierAt([0, 0, 1, 1], 0.3)).toBeCloseTo(0.3, 3);
  });

  it("interpolates between the sample's keyframes by offset", () => {
    const frames = [
      { offset: 0, scaleX: 1 },
      { offset: 0.5, scaleX: 2 },
      { offset: 1, scaleX: 1 },
    ];
    expect(valuesAt(frames, 0.25).scaleX).toBeCloseTo(1.5, 5);
    expect(valuesAt(frames, 0.5).scaleX).toBeCloseTo(2, 5);
    expect(valuesAt(frames, 0.75).scaleX).toBeCloseTo(1.5, 5);
  });
});

describe("level sign with null", () => {
  it("shows a dash, an empty bar, and the not-counted name with no progressbar", () => {
    render(<LevelSign level={null} />);
    const sign = screen.getByRole("group", { name: "Level: not counted yet" });
    expect(sign).toHaveTextContent("—");
    expect(sign).not.toHaveTextContent(/\d/);
    expect(screen.queryByRole("progressbar")).toBeNull();
  });

  it("bounces the badge when the level changes by a gain, not under reduce", () => {
    vi.useFakeTimers();
    const { rerender } = render(<LevelSign level={{ level: 3, xp: 90, xpForNext: 100 }} />);
    rerender(<LevelSign level={{ level: 4, xp: 10, xpForNext: 100 }} />);
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(playFrames).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("group", { name: "Level 4, 10 of 100 XP" })).toBeInTheDocument();
    playFrames.mockClear();
    const reduced = render(<LevelSign level={{ level: 3, xp: 90, xpForNext: 100 }} reduced />);
    reduced.rerender(<LevelSign level={{ level: 4, xp: 10, xpForNext: 100 }} reduced />);
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(playFrames).not.toHaveBeenCalled();
    expect(reduced.getAllByRole("group", { name: "Level 4, 10 of 100 XP" }).length).toBeGreaterThan(0);
  });
});

describe("run plank motion", () => {
  it("winds up on a press, then bursts and runs after 220 ms", () => {
    vi.useFakeTimers();
    const onRun = vi.fn();
    render(<RunPlank state="idle" onRun={onRun} />);
    fireEvent.click(screen.getByRole("button", { name: "Run" }));
    expect(screen.getByRole("button", { name: "Run" })).toHaveAttribute("data-state", "winding");
    expect(screen.getByRole("button", { name: "Run" })).toHaveAttribute("aria-disabled", "true");
    expect(onRun).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(220);
    });
    expect(onRun).toHaveBeenCalledTimes(1);
    expect(playFrames.mock.calls.length).toBeGreaterThan(10);
  });

  it("mirrors a winding state from props", () => {
    render(<RunPlank state="winding" onRun={() => undefined} />);
    expect(screen.getByRole("button", { name: "Run" })).toHaveAttribute("data-state", "winding");
    expect(playFrames).toHaveBeenCalledTimes(1);
  });

  it("under reduce: runs at once and starts no animation", () => {
    const onRun = vi.fn();
    render(<RunPlank state="idle" reduced onRun={onRun} />);
    fireEvent.click(screen.getByRole("button", { name: "Run" }));
    expect(onRun).toHaveBeenCalledTimes(1);
    expect(playFrames).not.toHaveBeenCalled();
  });
});

const rows = [
  { label: "Wheat harvested", value: "36" },
  { label: "Time", value: "13.6 s" },
  { label: "Verdict", value: "Clean" },
];

describe("results sheet motion", () => {
  it("parses numbers with their surrounding text", () => {
    expect(parseValue("13.6 s")?.format(6.8)).toBe("6.8 s");
    expect(parseValue("36")?.format(0)).toBe("0");
    expect(parseValue("Clean")).toBeNull();
  });

  it("shows no XP chip for null", () => {
    render(<ResultsSheet open rows={rows} xp={null} reduced onAgain={() => undefined} onClose={() => undefined} />);
    expect(screen.queryByText(/XP/)).not.toBeVisible();
  });

  it("accepts an empty row list", () => {
    render(<ResultsSheet open rows={[]} xp={null} onAgain={() => undefined} onClose={() => undefined} />);
    expect(screen.getByRole("dialog", { name: "Challenge passed" })).toBeInTheDocument();
  });

  it("staggers the rows and the chip, and stops when closed", () => {
    vi.useFakeTimers();
    const props = { rows, xp: 60, onAgain: () => undefined, onClose: () => undefined };
    const { rerender, container } = render(<ResultsSheet open {...props} />);
    const lit = (): number => container.querySelectorAll("li[class*='is-in']").length;
    expect(lit()).toBe(0);
    act(() => {
      vi.advanceTimersByTime(420);
    });
    expect(lit()).toBe(1);
    act(() => {
      vi.advanceTimersByTime(320);
    });
    expect(lit()).toBe(2);
    rerender(<ResultsSheet open={false} {...props} />);
    expect(lit()).toBe(0);
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(lit()).toBe(0);
  });

  it("under reduce: shows every row and final values at once, with no pop", () => {
    const { container } = render(<ResultsSheet open rows={rows} xp={60} reduced onAgain={() => undefined} onClose={() => undefined} />);
    expect(container.querySelectorAll("li[class*='is-in']")).toHaveLength(3);
    expect(screen.getByText("13.6 s")).toBeInTheDocument();
    expect(pop).not.toHaveBeenCalled();
  });
});

describe("loading veil", () => {
  const base: KitScreenProps = {
    island: { id: "home-farm", kicker: "Island 01", name: "Home Farm" },
    objective: { objective: "Plant", hints: [], hintsOpen: 1, onNextHint: () => undefined, hintOpen: false, onHintToggle: () => undefined },
    level: null,
    coins: null,
    crops: null,
    sky: { open: false, onToggle: () => undefined, time: "golden", onTime: () => undefined, cycle: false, onCycle: () => undefined, weather: "clear", onWeather: () => undefined },
    sound: { muted: false, onToggle: () => undefined },
    code: { fileName: "A.java", tag: null, code: "int a;", status: { text: "Ready", kind: "idle" }, folded: false, onFoldChange: () => undefined },
    run: { state: "idle", onRun: () => undefined },
    results: { open: false, rows: [], xp: null, onAgain: () => undefined, onClose: () => undefined },
    view: { onTour: () => undefined, onReset: () => undefined },
  };

  it("shows the status and makes the root inert", () => {
    const { container, rerender } = render(<KitScreen {...base} veil={{ text: "Loading the island" }} />);
    const root = container.querySelector("[data-kit-root]");
    expect(root).toHaveAttribute("inert");
    expect(screen.getAllByRole("status").some((node) => node.textContent === "Loading the island")).toBe(true);
    rerender(<KitScreen {...base} veil={null} />);
    expect(root).not.toHaveAttribute("inert");
    expect(container.querySelector("[data-kit-veil]")).toHaveAttribute("inert");
  });
});
