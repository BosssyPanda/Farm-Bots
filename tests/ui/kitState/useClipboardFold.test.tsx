import { act, fireEvent, render, screen } from "@testing-library/react";
import { useRef, type ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { resetSession, transitionSession } from "@/lib/stores/session";
import { useClipboardFold } from "@/lib/ui/kit/useClipboardFold";

/** The clipboard's parts as the kit marks them (data-kit-part "card" and "cardTab"; the fold button has aria-keyshortcuts C). */
function Clipboard({ busy }: { busy: boolean }): ReactElement {
  const root = useRef<HTMLDivElement>(null);
  const fold = useClipboardFold({ busy, root });
  return (
    <div ref={root}>
      <p>{fold.folded ? "folded" : "open"}</p>
      <aside data-kit-part="card" inert={fold.folded}>
        <button type="button" aria-keyshortcuts="C" onClick={() => fold.setByPlayer(true)}>
          Fold
        </button>
        <button type="button">Inside the card</button>
      </aside>
      <button type="button" data-kit-part="cardTab" inert={!fold.folded} onClick={() => fold.setByPlayer(false)}>
        Code
      </button>
      <button type="button" onClick={fold.toggleByPlayer}>
        Press C
      </button>
    </div>
  );
}

beforeEach(() => {
  resetSession();
});

afterEach(() => {
  resetSession();
});

describe("useClipboardFold", () => {
  it("folds while the screen is busy and unfolds afterwards", () => {
    const { rerender } = render(<Clipboard busy={false} />);
    expect(screen.getByText("open")).toBeInTheDocument();
    rerender(<Clipboard busy />);
    expect(screen.getByText("folded")).toBeInTheDocument();
    rerender(<Clipboard busy={false} />);
    expect(screen.getByText("open")).toBeInTheDocument();
  });

  it("keeps the player's choice over the automatic fold", () => {
    const { rerender } = render(<Clipboard busy />);
    fireEvent.click(screen.getByRole("button", { name: "Code" }));
    expect(screen.getByText("open")).toBeInTheDocument();
    rerender(<Clipboard busy={false} />);
    rerender(<Clipboard busy />);
    expect(screen.getByText("open")).toBeInTheDocument();
  });

  it("forgets a choice to keep it open when the next run starts, so that run folds it", () => {
    const { rerender } = render(<Clipboard busy={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Press C" }));
    fireEvent.click(screen.getByRole("button", { name: "Press C" }));
    expect(screen.getByText("open")).toBeInTheDocument();
    act(() => transitionSession("submitting"));
    rerender(<Clipboard busy />);
    expect(screen.getByText("folded")).toBeInTheDocument();
  });

  it("keeps a choice to fold through the next run", () => {
    const { rerender } = render(<Clipboard busy={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Fold" }));
    act(() => transitionSession("submitting"));
    rerender(<Clipboard busy />);
    rerender(<Clipboard busy={false} />);
    expect(screen.getByText("folded")).toBeInTheDocument();
  });

  it("moves focus from inside the card to the tab when the card folds", () => {
    const { rerender } = render(<Clipboard busy={false} />);
    screen.getByRole("button", { name: "Inside the card" }).focus();
    rerender(<Clipboard busy />);
    expect(screen.getByRole("button", { name: "Code" })).toHaveFocus();
  });

  it("moves focus from the tab to the fold button when the card opens", () => {
    render(<Clipboard busy={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Fold" }));
    const tab = screen.getByRole("button", { name: "Code" });
    tab.focus();
    fireEvent.click(tab);
    expect(screen.getByRole("button", { name: "Fold" })).toHaveFocus();
  });

  it("leaves focus alone when it is elsewhere on the screen", () => {
    const { rerender } = render(<Clipboard busy={false} />);
    const elsewhere = screen.getByRole("button", { name: "Press C" });
    elsewhere.focus();
    rerender(<Clipboard busy />);
    expect(elsewhere).toHaveFocus();
  });
});
