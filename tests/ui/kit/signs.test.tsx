import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import * as motion from "@/components/screens/kit/kitMotion";
import { CoinsSign, CropsSign, IslandSign, LevelSign, ObjectiveTicket } from "@/components/screens/kit/Signs";

vi.mock("@/components/screens/kit/kitMotion", async (original) => ({
  ...(await original<typeof import("@/components/screens/kit/kitMotion")>()),
  playFrames: vi.fn(() => () => undefined),
  pop: vi.fn(() => () => undefined),
}));

describe("kit signs", () => {
  it("renders the island sign", () => {
    render(<IslandSign kicker="Island 01" name="Home Farm" />);
    expect(screen.getByRole("heading", { level: 1, name: "Home Farm" })).toBeInTheDocument();
    expect(screen.getByText("Island 01")).toBeInTheDocument();
  });

  it("shows the hint note only when open, and toggles it", () => {
    const onToggle = vi.fn();
    const props = { objective: "Plant 3 rows", hint: "Use a loop.", onHintToggle: onToggle };
    const { rerender } = render(<ObjectiveTicket {...props} hintOpen={false} />);
    const button = screen.getByRole("button", { name: "Hint" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("dialog", { name: "Hint", hidden: true })).toHaveAttribute("inert");
    fireEvent.click(button);
    expect(onToggle).toHaveBeenCalledTimes(1);
    rerender(<ObjectiveTicket {...props} hintOpen />);
    expect(screen.getByRole("button", { name: "Hint" })).toHaveAttribute("aria-expanded", "true");
    const note = screen.getByRole("dialog", { name: "Hint" });
    expect(note).not.toHaveAttribute("inert");
    expect(note).toHaveTextContent("Use a loop.");
  });

  it("has no Hint button when there is no hint", () => {
    render(<ObjectiveTicket objective="Plant 3 rows" hint={null} hintOpen={false} onHintToggle={() => undefined} />);
    expect(screen.queryByRole("button", { name: "Hint" })).toBeNull();
    expect(screen.getByRole("group", { name: "Goal: Plant 3 rows" })).toHaveTextContent("Plant 3 rows");
  });

  it("names the level sign with level and XP", () => {
    render(<LevelSign level={{ level: 4, xp: 22, xpForNext: 100 }} />);
    expect(screen.getByRole("group", { name: "Level 4, 22 of 100 XP" })).toBeInTheDocument();
    const bar = screen.getByRole("progressbar", { name: "Experience" });
    expect(bar).toHaveAttribute("aria-valuenow", "22");
    expect(bar).toHaveAttribute("aria-valuetext", "22 of 100 XP");
  });

  it("renders values on the coins and crops signs", () => {
    render(<><CoinsSign value={1200} /><CropsSign value={36} /></>);
    expect(screen.getByRole("group", { name: "Coins: 1,200" })).toHaveTextContent("1,200");
    expect(screen.getByRole("group", { name: "Crops harvested: 36" })).toHaveTextContent("36");
  });

  it("renders a dash, never a number, for a null value", () => {
    render(<><CoinsSign value={null} /><CropsSign value={null} /></>);
    const coins = screen.getByRole("group", { name: "Coins: not counted yet" });
    const crops = screen.getByRole("group", { name: "Crops harvested: not counted yet" });
    expect(coins.textContent).toBe("\u2014");
    expect(crops.textContent).toBe("\u2014");
    expect(crops.textContent).not.toMatch(/\d/);
  });

  it("marks the crops sign as the harvest target and pops on change", () => {
    const pop = vi.mocked(motion.pop);
    pop.mockClear();
    const { rerender } = render(<CropsSign value={0} />);
    const sign = screen.getByRole("group", { name: /Crops harvested/ });
    expect(sign).toHaveAttribute("data-kit-target", "crops");
    expect(pop).not.toHaveBeenCalled();
    rerender(<CropsSign value={3} />);
    expect(pop).toHaveBeenCalledTimes(1);
    rerender(<CropsSign value={4} reduced />);
    expect(pop).toHaveBeenCalledTimes(1);
  });
});
