import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ResultsSheet } from "@/components/screens/kit/ResultsSheet";
import { RunPlank } from "@/components/screens/kit/RunPlank";
import { HelpLabel, ViewControls } from "@/components/screens/kit/ViewControls";

describe("run plank", () => {
  it("idle: Run is enabled and calls onRun", () => {
    const onRun = vi.fn();
    render(<RunPlank state="idle" reduced onRun={onRun} />);
    const button = screen.getByRole("button", { name: "Run" });
    expect(button).toHaveAttribute("aria-disabled", "false");
    fireEvent.click(button);
    expect(onRun).toHaveBeenCalledTimes(1);
  });

  it("running: shows Running, the phase and progress, and ignores clicks", () => {
    const onRun = vi.fn();
    render(<RunPlank state="running" progress={0.4} phase="Planting" onRun={onRun} />);
    const button = screen.getByRole("button", { name: "Running" });
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).toHaveAttribute("data-state", "running");
    expect(screen.getByText("Planting")).toBeInTheDocument();
    expect(button.querySelector("i")?.getAttribute("style")).toContain("--k: 0.4");
    fireEvent.click(button);
    expect(onRun).not.toHaveBeenCalled();
  });

  it("disabled: aria-disabled, not the disabled attribute, and no click", () => {
    const onRun = vi.fn();
    render(<RunPlank state="idle" disabled onRun={onRun} />);
    const button = screen.getByRole("button", { name: "Run" });
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).not.toBeDisabled();
    fireEvent.click(button);
    expect(onRun).not.toHaveBeenCalled();
  });
});

const rows = [
  { label: "Wheat harvested", value: "36" },
  { label: "Time", value: "13.6 s" },
];

describe("results sheet", () => {
  it("open: stamp, rows, XP chip and both buttons", () => {
    const onAgain = vi.fn();
    const onClose = vi.fn();
    render(<ResultsSheet open rows={rows} xp={60} reduced onAgain={onAgain} onClose={onClose} />);
    expect(screen.getByRole("dialog", { name: "Challenge passed" })).toBeInTheDocument();
    expect(screen.getByText("Wheat harvested")).toBeInTheDocument();
    expect(screen.getByText("13.6 s")).toBeInTheDocument();
    expect(screen.getByText("+60 XP")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Run again" }));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onAgain).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closed: inert, so not in the accessibility tree", () => {
    render(<ResultsSheet open={false} rows={rows} xp={60} onAgain={() => undefined} onClose={() => undefined} />);
    expect(screen.getByRole("dialog", { hidden: true })).toHaveAttribute("inert");
  });

  it("hides the XP chip at 0 and blocks a disabled Run again", () => {
    const onAgain = vi.fn();
    render(<ResultsSheet open rows={rows} xp={0} againDisabled onAgain={onAgain} onClose={() => undefined} />);
    expect(screen.queryByText("+0 XP")).not.toBeVisible();
    const again = screen.getByRole("button", { name: "Run again" });
    expect(again).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(again);
    expect(onAgain).not.toHaveBeenCalled();
  });
});

describe("view controls and help", () => {
  it("renders Tour, Reset view and the help label", () => {
    const onTour = vi.fn();
    const onReset = vi.fn();
    render(<><ViewControls onTour={onTour} onReset={onReset} /><HelpLabel /></>);
    fireEvent.click(screen.getByRole("button", { name: "Tour" }));
    fireEvent.click(screen.getByRole("button", { name: "Reset view" }));
    expect(onTour).toHaveBeenCalledTimes(1);
    expect(onReset).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Drag to look around/)).toBeInTheDocument();
  });
});
