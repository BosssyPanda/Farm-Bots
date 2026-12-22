import type { ReactElement } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { REDUCED_MOTION_QUERY } from "@/lib/ui/motionPolicy";
import { CODE_AREA_CLASS, CodeClipboard, CodeLines, type CodeClipboardProps } from "@/components/screens/kit/CodeClipboard";
import { tokenizeLine } from "@/components/screens/kit/highlight";

describe("highlighter", () => {
  it("marks keywords, types, methods, numbers and comments", () => {
    const kinds = (line: string): string[] => tokenizeLine(line).filter((t) => t.kind !== null).map((t) => `${t.kind}:${t.text}`);
    expect(kinds("for (int row = 0; row < 3; row++) {")).toEqual(["k:for", "k:int", "n:0", "n:3"]);
    expect(kinds("drone.plant(Crop.WHEAT);")).toEqual(["m:plant", "t:Crop", "t:WHEAT"]);
    expect(kinds("// Later, when it is ripe:")).toEqual(["c:// Later, when it is ripe:"]);
    expect(kinds("while (drone.harvest()) {")).toEqual(["k:while", "m:harvest"]);
  });

  it("keeps every character", () => {
    const line = '    String s = "a // b"; // c';
    expect(tokenizeLine(line).map((t) => t.text).join("")).toBe(line);
  });
});

const props: CodeClipboardProps = {
  fileName: "Strategy.java",
  tag: "Scripted demo",
  code: "int a = 1;\n// done",
  status: { text: "Ready", kind: "idle" },
  folded: false,
  onFoldChange: () => undefined,
};

describe("code clipboard", () => {
  it("open: header, numbered lines, tag and status", () => {
    render(<CodeClipboard {...props} />);
    expect(screen.getByRole("complementary", { name: "Strategy.java" })).toBeInTheDocument();
    expect(screen.getByText("Scripted demo")).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Java source, 2 lines" }).querySelectorAll("li")).toHaveLength(2);
    expect(screen.getByRole("status")).toHaveTextContent("Ready");
    expect(screen.getByRole("status")).toHaveAttribute("data-kind", "idle");
  });

  it("shows no tag when null", () => {
    render(<CodeClipboard {...props} tag={null} />);
    expect(screen.queryByText("Scripted demo")).toBeNull();
  });

  it("folds from the card and unfolds from the tab", () => {
    const onFoldChange = vi.fn();
    const { rerender } = render(<CodeClipboard {...props} onFoldChange={onFoldChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Fold code card" }));
    expect(onFoldChange).toHaveBeenLastCalledWith(true);
    rerender(<CodeClipboard {...props} folded onFoldChange={onFoldChange} />);
    expect(document.querySelector("aside")).toHaveAttribute("inert");
    expect(screen.getByRole("button", { name: "Code" })).not.toHaveAttribute("inert");
    fireEvent.click(screen.getByRole("button", { name: "Code" }));
    expect(onFoldChange).toHaveBeenLastCalledWith(false);
  });

  it("passes the status kind through", () => {
    render(<CodeClipboard {...props} status={{ text: "Passed", kind: "pass" }} />);
    expect(screen.getByRole("status")).toHaveAttribute("data-kind", "pass");
  });
});

describe("code clipboard with an editor", () => {
  it("shows the editor in place of the static code, and says when the player reaches for the clipboard", () => {
    const onReach = vi.fn();
    render(<CodeClipboard {...props} editor={<div data-testid="editor" />} onReach={onReach} />);
    expect(screen.getByTestId("editor")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Java source, 2 lines" })).toBeNull();
    fireEvent.pointerEnter(screen.getByRole("complementary", { name: "Strategy.java" }));
    expect(onReach).toHaveBeenCalledTimes(1);
    fireEvent.focus(screen.getByRole("button", { name: "Fold code card" }));
    expect(onReach).toHaveBeenCalledTimes(2);
  });

  it("lends an editor the static lines and the code area's class, so the swap keeps the look", () => {
    const { container } = render(<CodeLines code={"int a = 1;\nint b = 2;"} marked={[2]} />);
    expect(screen.getByRole("list", { name: "Java source, 2 lines" })).toBeInTheDocument();
    expect(container.querySelector('li[data-line="2"]')).toHaveAttribute("data-marked", "true");
    expect(CODE_AREA_CLASS.length).toBeGreaterThan(0);
  });
});


/** 30 px rows in a 240 px window; jsdom has no layout, so every box is worked out from the row's number and the scroll. */
function stubLayout(): void {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const rect = (top: number, height: number): DOMRect => ({ top, bottom: top + height, height, left: 0, right: 100, width: 100, x: 0, y: top, toJSON: () => ({}) });
    if (this.dataset.line !== undefined) return rect((Number(this.dataset.line) - 1) * 30 - (this.closest<HTMLElement>("[class*='card-body']")?.scrollTop ?? 0), 30);
    if (this.className.includes("card-body")) return rect(0, 240);
    if (this.className.includes("lesson-foot")) return rect(870 - (this.closest<HTMLElement>("[class*='card-body']")?.scrollTop ?? 0), 40);
    return rect(0, 0);
  });
}

function rows(lit: number | null): ReactElement {
  return (
    <ol>
      {Array.from({ length: 30 }, (_, i) => (
        <li key={i} data-line={i + 1} data-lit={lit === i + 1 ? "true" : undefined}>{i + 1}</li>
      ))}
    </ol>
  );
}

describe("code clipboard follows the lit line of a Watch", () => {
  afterEach(() => vi.restoreAllMocks());

  it("keeps the lit line in view with a line above and below, going down and back up, and leaves a re-render alone", () => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === REDUCED_MOTION_QUERY, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
    stubLayout();
    const { container, rerender } = render(<CodeClipboard {...props} editor={rows(null)} />);
    const body = container.querySelector<HTMLElement>("[class*='card-body']");
    if (body === null) throw new Error("no card body");
    Object.defineProperty(body, "scrollHeight", { configurable: true, value: 900 });
    Object.defineProperty(body, "clientHeight", { configurable: true, value: 240 });
    const view = (line: number): { top: number; bottom: number } => {
      const top = (line - 1) * 30 - body.scrollTop;
      return { top, bottom: top + 30 };
    };
    rerender(<CodeClipboard {...props} editor={rows(20)} />);
    expect(view(20).top).toBeGreaterThanOrEqual(30);
    expect(view(20).bottom).toBeLessThanOrEqual(240 - 44);
    rerender(<CodeClipboard {...props} editor={rows(4)} />);
    expect(view(4).top).toBeGreaterThanOrEqual(30);
    body.scrollTop = 500;
    rerender(<CodeClipboard {...props} editor={rows(4)} status={{ text: "again", kind: "idle" }} />);
    expect(body.scrollTop).toBe(500);
    vi.unstubAllGlobals();
  });

  it("brings the end message into view when the Watch has ended, although the last line is still lit", () => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === REDUCED_MOTION_QUERY, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
    stubLayout();
    const { container, rerender } = render(<CodeClipboard {...props} editor={rows(29)} foot={<p>Line 29 is running.</p>} />);
    const body = container.querySelector<HTMLElement>("[class*='card-body']");
    if (body === null) throw new Error("no card body");
    Object.defineProperty(body, "scrollHeight", { configurable: true, value: 910 });
    Object.defineProperty(body, "clientHeight", { configurable: true, value: 240 });
    rerender(<CodeClipboard {...props} editor={rows(29)} foot={<p>Line 29 is running.</p>} resultTick={1} />);
    const before = body.scrollTop;
    rerender(<CodeClipboard {...props} editor={rows(29)} foot={<p>All the lines have run.</p>} resultTick={2} />);
    const end = 870 - body.scrollTop;
    expect(body.scrollTop).toBeGreaterThan(before);
    expect(end + 40).toBeLessThanOrEqual(240);
    vi.unstubAllGlobals();
  });
});
