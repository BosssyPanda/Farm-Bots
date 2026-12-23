import { describe, expect, it, vi } from "vitest";
import { followCaret, paperShift, showMarkedLine } from "@/lib/editor/followCaret";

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

  it("goes to the line that the reason names, in the live editor and in the still page before it, and once more when the note stands", () => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "setTimeout", "clearTimeout"] });
    const paper = document.createElement("div");
    paper.setAttribute("data-kit-paper", "");
    const host = document.createElement("div");
    host.innerHTML = '<ol><li>1</li><li data-marked="true">14</li></ol>';
    paper.append(host);
    let bottom = 500;
    paper.getBoundingClientRect = () => ({ top: 100, bottom, height: bottom - 100 }) as DOMRect;
    host.getBoundingClientRect = () => ({ top: 100 - paper.scrollTop }) as DOMRect;
    const row = host.querySelector<HTMLElement>("[data-marked]");
    if (row !== null) row.getBoundingClientRect = () => ({ top: 700 - paper.scrollTop, height: 30 }) as DOMRect;
    const stop = showMarkedLine(host, null, 14);
    vi.advanceTimersByTime(20);
    expect(paper.scrollTop).toBe(260);
    bottom = 300;
    vi.advanceTimersByTime(400);
    expect(paper.scrollTop).toBe(460);
    stop();
    paper.scrollTop = 0;
    const asked: number[] = [];
    const created = { getContainerDomNode: () => host, getScrolledVisiblePosition: ({ lineNumber }: { lineNumber: number }) => (asked.push(lineNumber), { top: 600, left: 0, height: 30 }) };
    const stopLive = showMarkedLine(host, created as never, 14);
    vi.advanceTimersByTime(20);
    expect([asked[0], paper.scrollTop]).toEqual([14, 460]);
    stopLive();
    vi.useRealTimers();
  });
});
