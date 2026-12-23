// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ExtrasNote } from "@/components/screens/kit/ResultsExtrasView";
import { WordsHost } from "@/components/screens/kitIsland/WordsHost";
import { setSingleKeys } from "@/lib/stores/settings";
import { useWords } from "@/lib/stores/words";

afterEach(() => {
  cleanup();
  act(() => {
    useWords.getState().setOpen(false);
    setSingleKeys(true);
  });
});

describe("the way into the Java words on an island", () => {
  it("opens with the key ?, and not when single keys are switched off in Settings", () => {
    render(<WordsHost />);
    act(() => setSingleKeys(false));
    fireEvent.keyDown(window, { key: "?" });
    expect(useWords.getState().open).toBe(false);
    act(() => setSingleKeys(true));
    fireEvent.keyDown(window, { key: "?" });
    expect(useWords.getState().open).toBe(true);
  });
});

describe("the line about fewer steps on the results paper", () => {
  const extras = { best: { steps: 0, newBest: false, oldBest: null }, rightRow: 1, bar: null, mastered: [], gold: null };
  it("stands only where fewer steps are possible", () => {
    const { rerender } = render(<ExtrasNote extras={extras} />);
    expect(screen.queryByText(/Fewer than/)).toBeNull();
    rerender(<ExtrasNote extras={{ ...extras, best: { ...extras.best, steps: 14 } }} />);
    expect(screen.getByText("Fewer than 14? Run again anytime.")).toBeTruthy();
  });
});
