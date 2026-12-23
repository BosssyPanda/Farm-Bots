import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useRef, useState, type ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WordList } from "@/lib/editor/WordList";
import { buildSource, type CardLike } from "@/lib/editor/suggest";

const card: CardLike = { code: ["drone.plant(Crop.WHEAT);", "drone.moveEast();", "drone.moveWest();", "Crop saved = drone.harvest();"], parts: [] };
const source = buildSource({ cards: [card], given: [], lines: new Map([["drone.moveEast", "Moves Bossy 1 tile east."]]) });

function Lines({ before = "", locked = false }: { readonly before?: string; readonly locked?: boolean }): ReactElement {
  const field = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState("");
  return (
    <div>
      <ol>
        {text.split("\n").map((row, i) => (
          <li key={i} data-line={i + 1}>
            <code>{row}</code>
          </li>
        ))}
      </ol>
      <textarea ref={field} aria-label="code" value={text} readOnly={locked} onChange={(event) => setText(event.target.value)} />
      <WordList fieldRef={field} source={source} before={before} after="" />
    </div>
  );
}

const field = (): HTMLTextAreaElement => screen.getByRole("textbox") as HTMLTextAreaElement;
/** One real key press: the letter goes in at the end and the field says what kind of change it was. */
function type(letters: string): void {
  for (const letter of letters) {
    const input = field();
    act(() => {
      input.setRangeText(letter, input.selectionStart, input.selectionEnd, "end");
      input.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: letter }));
      vi.advanceTimersByTime(40);
    });
  }
}
const offered = (): string[] => screen.queryAllByRole("option").map((option) => option.querySelector(".word-list-name")?.textContent ?? "");

beforeEach(() => void vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "setTimeout", "performance"] }));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the word list in a lesson's own lines", () => {
  it("opens after the dot with the words met so far, and narrows with every letter", () => {
    render(<Lines />);
    type("drone");
    type(".");
    expect(offered()).toEqual(["plant", "harvest", "moveEast", "moveWest"]);
    type("m");
    expect(offered()).toEqual(["moveEast", "moveWest"]);
    expect(screen.getByText("Moves Bossy 1 tile east.")).toBeTruthy();
    expect(field().getAttribute("aria-activedescendant")).toBe(screen.getAllByRole("option")[0]?.id);
  });

  it("Down and Enter take a word with its brackets; the caret goes inside when it needs a value", () => {
    render(<Lines />);
    type("drone.m");
    fireEvent.keyDown(field(), { key: "ArrowDown" });
    fireEvent.keyDown(field(), { key: "Enter" });
    expect(field().value).toBe("drone.moveWest()");
    expect(offered()).toEqual([]);
    act(() => field().setSelectionRange(16, 16));
    type("\ndrone.pl");
    fireEvent.keyDown(field(), { key: "Tab" });
    expect(field().value).toBe("drone.moveWest()\ndrone.plant()");
    expect(field().selectionStart).toBe(field().value.length - 1);
  });

  it("Escape closes it, and Enter then makes a new line as ever", () => {
    render(<Lines />);
    type("drone.");
    fireEvent.keyDown(field(), { key: "Escape" });
    expect(offered()).toEqual([]);
    expect(fireEvent.keyDown(field(), { key: "Enter" })).toBe(true);
  });

  it("offers a name the locked lines above declare, and nothing in a comment or while the step is locked", () => {
    const { unmount } = render(<Lines before={"int total = 0;\n"} />);
    type("to");
    expect(offered()).toEqual(["total"]);
    unmount();
    const second = render(<Lines />);
    type("// drone.");
    expect(offered()).toEqual([]);
    second.unmount();
    render(<Lines locked />);
    type("drone.");
    expect(offered()).toEqual([]);
  });
});
