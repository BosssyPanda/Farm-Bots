import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { KIT_COPY } from "@/components/screens/kit/copy";
import { ResultsSheet } from "@/components/screens/kit/ResultsSheet";

/** The founder's label (line 125); the sheet takes it from the island kit's copy. */
const NEXT_LABEL = "Next challenge";
const ROWS = [{ label: "Hidden tests passed", value: "20 of 20" }];

function actions(): HTMLElement[] {
  return within(screen.getByRole("dialog", { name: KIT_COPY.resultsTitle })).getAllByRole("button");
}

describe("results sheet: Next challenge after a pass", () => {
  it("makes Next challenge the main plank, with Run again and Close beside it as secondary buttons", () => {
    const onNext = vi.fn();
    const onAgain = vi.fn();
    const onClose = vi.fn();
    render(<ResultsSheet open reduced rows={ROWS} xp={null} next={{ label: NEXT_LABEL, onNext }} onAgain={onAgain} onClose={onClose} />);
    const [next, again, close] = actions();
    expect(actions().map((button) => button.textContent)).toEqual([NEXT_LABEL, KIT_COPY.runAgain, KIT_COPY.close]);
    expect(next?.className).toMatch(/big-btn/);
    expect(again?.className).toMatch(/quiet-btn/);
    expect(close?.className).toMatch(/quiet-btn/);
    fireEvent.click(screen.getByRole("button", { name: NEXT_LABEL }));
    expect(onNext).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: KIT_COPY.runAgain }));
    expect(onAgain).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: KIT_COPY.close }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("stays as it was without a next challenge: Run again is the main plank, then Close", () => {
    render(<ResultsSheet open reduced rows={ROWS} xp={null} next={null} onAgain={() => undefined} onClose={() => undefined} />);
    const [again, close] = actions();
    expect(actions()).toHaveLength(2);
    expect(again).toHaveTextContent(KIT_COPY.runAgain);
    expect(again?.className).toMatch(/big-btn/);
    expect(close).toHaveTextContent(KIT_COPY.close);
    expect(screen.queryByRole("button", { name: NEXT_LABEL })).toBeNull();
  });

  it("keeps a disabled Run again inert as the secondary button too", () => {
    const onAgain = vi.fn();
    render(<ResultsSheet open reduced rows={ROWS} xp={null} againDisabled next={{ label: NEXT_LABEL, onNext: () => undefined }} onAgain={onAgain} onClose={() => undefined} />);
    const again = screen.getByRole("button", { name: KIT_COPY.runAgain });
    expect(again).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(again);
    expect(onAgain).not.toHaveBeenCalled();
  });
});
