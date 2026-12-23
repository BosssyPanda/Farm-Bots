import { fireEvent, render, screen, within } from "@testing-library/react";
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
    const props = { objective: "Plant 3 rows", hints: ["Use a loop."], hintsOpen: 1, onNextHint: () => undefined, onHintToggle: onToggle };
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
    render(<ObjectiveTicket objective="Plant 3 rows" hints={[]} hintsOpen={1} onNextHint={() => undefined} hintOpen={false} onHintToggle={() => undefined} />);
    expect(screen.queryByRole("button", { name: "Hint" })).toBeNull();
    expect(screen.getByRole("group", { name: "Goal: Plant 3 rows" })).toHaveTextContent("Plant 3 rows");
  });

  describe("the hint ladder (founder, 2026-12-22)", () => {
    const HINTS = ["Count the tiles.", "Use a loop.", "for (int i = 0; i < 3; i++) {\n    drone.moveEast();\n}"] as const;

    function ladder(open: number, onNext: () => void = () => undefined) {
      return <ObjectiveTicket objective="Plant 3 rows" hints={HINTS} hintsOpen={open} onNextHint={onNext} hintOpen onHintToggle={() => undefined} />;
    }

    it("shows hint 1 with its heading and a Next hint button, and nothing of the later hints", () => {
      render(ladder(1));
      const note = screen.getByRole("dialog", { name: "Hint" });
      expect(within(note).getByRole("group", { name: "Hint 1 of 3. Count the tiles." })).toBeInTheDocument();
      expect(note).not.toHaveTextContent("Use a loop.");
      expect(within(note).getByRole("button", { name: "Next hint" })).toBeInTheDocument();
    });

    it("stacks the opened hints in order, newest last, and keeps the line breaks of a code hint", () => {
      const { container } = render(ladder(3));
      const items = [...container.querySelectorAll<HTMLElement>("[data-hint]")];
      expect(items.map((item) => item.getAttribute("data-hint"))).toEqual(["1", "2", "3"]);
      expect(items.map((item) => item.querySelector("p")?.textContent)).toEqual(["Hint 1 of 3", "Hint 2 of 3", "Hint 3 of 3"]);
      const code = items[2]?.querySelectorAll("p")[1];
      expect(code?.textContent).toBe(HINTS[2]);
      expect(code?.className).toContain("hint-text");
      expect(code?.className).toContain("hint-code");
    });

    it("drops the Next hint button once the last hint is open", () => {
      render(ladder(3));
      expect(screen.queryByRole("button", { name: "Next hint" })).toBeNull();
    });

    it("Next hint asks for the next hint and the new hint takes the focus", () => {
      const onNext = vi.fn();
      const { rerender } = render(ladder(1, onNext));
      fireEvent.click(screen.getByRole("button", { name: "Next hint" }));
      expect(onNext).toHaveBeenCalledTimes(1);
      rerender(ladder(2, onNext));
      expect(screen.getByRole("group", { name: "Hint 2 of 3. Use a loop." })).toHaveFocus();
      fireEvent.click(screen.getByRole("button", { name: "Next hint" }));
      rerender(ladder(3, onNext));
      expect(screen.getByRole("group", { name: /^Hint 3 of 3\./ })).toHaveFocus();
    });

    it("does not steal the focus when the note is merely re-rendered", () => {
      const { rerender } = render(ladder(1));
      rerender(ladder(1));
      expect(document.body).toHaveFocus();
    });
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
    expect(crops.textContent).toBe("\u2014All time");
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
