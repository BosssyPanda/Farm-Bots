import { fireEvent, render, screen } from "@testing-library/react";
import type { KeyboardEvent, ReactElement } from "react";
import { describe, expect, it, vi, type Mock } from "vitest";
import { EDITOR_HOST_ATTRIBUTE } from "@/lib/ui/kit/keys";
import { useScreenKeys, type ScreenKeyHandlers, type ScreenKeyOptions } from "@/lib/ui/kit/useScreenKeys";

const OPTIONS: ScreenKeyOptions = { letters: true, blocked: false, hasHint: true, popoverOpen: false, resultsOpen: false, canRun: true };

type HandlerMocks = { readonly [K in keyof ScreenKeyHandlers]: Mock<() => void> };

function handlers(): HandlerMocks {
  return {
    onRun: vi.fn<() => void>(),
    onClosePopover: vi.fn<() => void>(),
    onCloseResults: vi.fn<() => void>(),
    onMute: vi.fn<() => void>(),
    onToggleHint: vi.fn<() => void>(),
    onFoldClipboard: vi.fn<() => void>(),
    onResetView: vi.fn<() => void>(),
  };
}

/** The scene region's own keys, as [world]'s island view takes them: it prevents what it handles. */
function sceneKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
  if (["Enter", "r", "R", "f", "Home"].includes(event.key)) event.preventDefault();
}

/** `written`: nothing is left to write on the page, so its letters are shortcuts (tests/ui/signs/lettersIntoCode.test.tsx has the other case). */
function Screen({ options, on, onHostKey, written = false }: { options: ScreenKeyOptions; on: ScreenKeyHandlers; onHostKey?: () => void; written?: boolean }): ReactElement {
  useScreenKeys(options, on);
  const editorHost = { [EDITOR_HOST_ATTRIBUTE]: "" };
  return (
    <main>
      <button type="button">Run</button>
      <input aria-label="name" />
      <div {...editorHost} onKeyDown={onHostKey}>
        <textarea aria-label="code" readOnly={written} />
      </div>
      <div role="application" tabIndex={0} aria-label="Home Farm" onKeyDown={sceneKeyDown} />
    </main>
  );
}

describe("useScreenKeys", () => {
  it("calls the handler a page key names", () => {
    const on = handlers();
    render(<Screen options={OPTIONS} on={on} written />);
    fireEvent.keyDown(screen.getByRole("button", { name: "Run" }), { key: "m" });
    fireEvent.keyDown(document.body, { key: "c" });
    fireEvent.keyDown(document.body, { key: "h" });
    expect(on.onMute).toHaveBeenCalledTimes(1);
    expect(on.onFoldClipboard).toHaveBeenCalledTimes(1);
    expect(on.onToggleHint).toHaveBeenCalledTimes(1);
  });

  it("calls none of them for a letter while there is code to write: the letter goes there (owner pick 2026-12-24)", () => {
    const on = handlers();
    render(<Screen options={OPTIONS} on={on} />);
    fireEvent.keyDown(screen.getByRole("button", { name: "Run" }), { key: "m" });
    expect(on.onMute).not.toHaveBeenCalled();
    expect(screen.getByRole("textbox", { name: "code" })).toHaveValue("m");
    expect(screen.getByRole("textbox", { name: "code" })).toHaveFocus();
  });

  it("runs on Mod+Enter typed in the editor, before the editor can see it", () => {
    const on = handlers();
    const onHostKey = vi.fn();
    render(<Screen options={OPTIONS} on={on} onHostKey={onHostKey} />);
    const notPrevented = fireEvent.keyDown(screen.getByRole("textbox", { name: "code" }), { key: "Enter", ctrlKey: true });
    expect(on.onRun).toHaveBeenCalledTimes(1);
    expect(notPrevented).toBe(false);
    expect(onHostKey).not.toHaveBeenCalled();
  });

  it("runs on Mod+Enter on the scene region, which never pins a tile for it", () => {
    const on = handlers();
    render(<Screen options={OPTIONS} on={on} />);
    const notPrevented = fireEvent.keyDown(screen.getByRole("application"), { key: "Enter", metaKey: true });
    expect(on.onRun).toHaveBeenCalledTimes(1);
    expect(notPrevented).toBe(false);
  });

  it("keeps Mod+Enter from the editor while a run cannot start, without running", () => {
    const on = handlers();
    render(<Screen options={{ ...OPTIONS, canRun: false }} on={on} />);
    const notPrevented = fireEvent.keyDown(screen.getByRole("textbox", { name: "code" }), { key: "Enter", ctrlKey: true });
    expect(on.onRun).not.toHaveBeenCalled();
    expect(notPrevented).toBe(false);
  });

  it("leaves the scene region the keys it takes: R there is the scene's own reset", () => {
    const on = handlers();
    render(<Screen options={OPTIONS} on={on} written />);
    fireEvent.keyDown(screen.getByRole("application"), { key: "r" });
    expect(on.onResetView).not.toHaveBeenCalled();
    fireEvent.keyDown(document.body, { key: "r" });
    expect(on.onResetView).toHaveBeenCalledTimes(1);
  });

  it("ignores letters typed in a field or the editor", () => {
    const on = handlers();
    render(<Screen options={OPTIONS} on={on} />);
    fireEvent.keyDown(screen.getByRole("textbox", { name: "name" }), { key: "m" });
    fireEvent.keyDown(screen.getByRole("textbox", { name: "code" }), { key: "m" });
    expect(on.onMute).not.toHaveBeenCalled();
  });

  it("closes with Escape and stops the key there, reading the latest state without re-attaching", () => {
    const on = handlers();
    const { rerender } = render(<Screen options={OPTIONS} on={on} />);
    expect(fireEvent.keyDown(document.body, { key: "Escape" })).toBe(true);
    rerender(<Screen options={{ ...OPTIONS, popoverOpen: true }} on={on} />);
    expect(fireEvent.keyDown(document.body, { key: "Escape" })).toBe(false);
    expect(on.onClosePopover).toHaveBeenCalledTimes(1);
    rerender(<Screen options={{ ...OPTIONS, resultsOpen: true }} on={on} />);
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(on.onCloseResults).toHaveBeenCalledTimes(1);
  });

  it("stops listening when the screen goes", () => {
    const on = handlers();
    const { unmount } = render(<Screen options={OPTIONS} on={on} />);
    unmount();
    fireEvent.keyDown(document.body, { key: "m" });
    fireEvent.keyDown(document.body, { key: "Enter", ctrlKey: true });
    expect(on.onMute).not.toHaveBeenCalled();
    expect(on.onRun).not.toHaveBeenCalled();
  });
});
