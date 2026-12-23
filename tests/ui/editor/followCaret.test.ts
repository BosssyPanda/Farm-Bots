import { describe, expect, it, vi } from "vitest";
import { followCaret, paperShift } from "@/lib/editor/followCaret";

describe("the paper follows the caret", () => {
  const line = (top: number) => ({ top, height: 30 });

  it("scrolls down when the line would lie under the lower edge, up when it lies over the upper one, and rests in between", () => {
    // The visible part goes from 100 to 500.
    expect(paperShift(line(300), 100, 500)).toBe(0);
    expect(paperShift(line(440), 100, 500)).toBe(0);
    expect(paperShift(line(441), 100, 500)).toBe(1);
    expect(paperShift(line(800), 100, 500)).toBe(360);
    expect(paperShift(line(130), 100, 500)).toBe(0);
    expect(paperShift(line(40), 100, 500)).toBe(-90);
  });

  it("in a very small part the line itself comes first", () => {
    expect(paperShift(line(300), 280, 320)).toBe(20);
    expect(300 - paperShift(line(300), 280, 320)).toBe(280);
  });

  it("follows typing and the arrow keys, not a click and not code put in from outside", () => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame"] });
    const paper = document.createElement("div");
    paper.setAttribute("data-kit-paper", "");
    const host = document.createElement("div");
    paper.append(host);
    paper.getBoundingClientRect = () => ({ top: 100, bottom: 500, height: 400 }) as DOMRect;
    host.getBoundingClientRect = () => ({ top: 100 - paper.scrollTop }) as DOMRect;
    let listener: (event: { source: string; reason: number }) => void = () => undefined;
    const created = {
      getContainerDomNode: () => host,
      getPosition: () => ({ lineNumber: 20, column: 1 }),
      getScrolledVisiblePosition: () => ({ top: 600, left: 0, height: 30 }),
      onDidChangeCursorPosition: (heard: typeof listener) => ((listener = heard), { dispose: () => undefined }),
    };
    const following = followCaret(created as never);
    for (const event of [{ source: "mouse", reason: 3 }, { source: "api", reason: 0 }, { source: "keyboard", reason: 1 }]) listener(event);
    vi.runAllTimers();
    expect(paper.scrollTop).toBe(0);
    listener({ source: "keyboard", reason: 0 });
    vi.runAllTimers();
    // The line's lower edge and 1 line of air stand at the paper's lower edge.
    expect(paper.scrollTop).toBe(260);
    following.dispose();
    vi.useRealTimers();
  });
});
