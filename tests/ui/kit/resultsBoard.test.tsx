import { render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { DASH, KIT_COPY } from "@/components/screens/kit/copy";
import { KitScreen, type KitScreenProps } from "@/components/screens/kit/KitScreen";
import { ResultsBoard } from "@/components/screens/kit/ResultsBoard";
import styles from "@/components/screens/kit/resultsBoard.module.css";
import type { BoardValue, KitBoard } from "@/lib/ui/kit/board";

const METHOD = "fullBaskets(crops, basketSize)";
const CALL = "fullBaskets(401, 1)";
const lit = (text: string): BoardValue => ({ kind: "literal", text });
const NOTHING: BoardValue = { kind: "nothing" };
const PENDING: BoardValue = { kind: "pending" };

/** The board in each row of its table (lib/ui/kit/board.ts), as the rules give it. */
const BOARDS = {
  ready: { state: "ready", call: METHOD, rows: null },
  running: { state: "running", call: CALL, rows: { returned: PENDING, expected: PENDING, wrong: false } },
  passed: { state: "passed", call: CALL, rows: { returned: lit("401"), expected: lit("401"), wrong: false } },
  notYet: { state: "not-yet", call: CALL, rows: { returned: lit("0"), expected: lit("401"), wrong: true } },
  compileError: { state: "not-yet", call: CALL, rows: null },
  threw: { state: "not-yet", call: CALL, rows: { returned: NOTHING, expected: lit("401"), wrong: false } },
  noSingleValue: { state: "passed", call: "tests(4)", rows: { returned: lit('"0:0 3:0 4:1"'), expected: null, wrong: false } },
} as const satisfies Readonly<Record<string, KitBoard>>;

const region = (): HTMLElement => screen.getByRole("region", { name: KIT_COPY.boardTitle });

/** Every text the board holds, in DOM order: what a screen reader reads, in the order it reads it. */
function texts(element: HTMLElement): string[] {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const found: string[] = [];
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const text = node.textContent?.trim() ?? "";
    if (text !== "") found.push(text);
  }
  return found;
}

describe("ResultsBoard", () => {
  it("is a region named by its visible heading", () => {
    render(<ResultsBoard board={BOARDS.notYet} />);
    expect(within(region()).getByRole("heading", { level: 2, name: KIT_COPY.boardTitle })).toBeInTheDocument();
  });

  it("reads in order: the heading, the call, Returned and its value, Expected and its value, then the stamp", () => {
    render(<ResultsBoard board={BOARDS.notYet} />);
    expect(texts(region())).toEqual([KIT_COPY.boardTitle, CALL, KIT_COPY.boardReturned, "0", KIT_COPY.boardExpected, "401", KIT_COPY.notYet]);
  });

  it.each(Object.entries(BOARDS))("%s: nothing focusable, no tabindex and nothing hidden from screen readers", (_name, board) => {
    render(<ResultsBoard board={board} />);
    expect(region().querySelectorAll("a[href], button, input, select, textarea, [tabindex], [contenteditable], [aria-hidden]")).toHaveLength(0);
  });

  it("ready: the heading and the method line only, so the board is shorter", () => {
    render(<ResultsBoard board={BOARDS.ready} />);
    expect(texts(region())).toEqual([KIT_COPY.boardTitle, METHOD]);
    expect(region().querySelector("dl")).toBeNull();
    expect(screen.getByText(METHOD).closest("p")?.nextElementSibling).toBeNull();
  });

  it("running: the call and rows as they were, every value the dash, no stamp, the stamp's place kept", () => {
    render(<ResultsBoard board={BOARDS.running} />);
    expect(texts(region())).toEqual([KIT_COPY.boardTitle, CALL, KIT_COPY.boardReturned, DASH, KIT_COPY.boardExpected, DASH]);
    const foot = region().querySelector("dl")?.nextElementSibling;
    expect(foot?.className).toContain(styles.foot);
    expect(foot?.textContent).toBe("");
  });

  it("passed: both values, nothing marked wrong, and the PASSED stamp", () => {
    render(<ResultsBoard board={BOARDS.passed} />);
    expect(texts(region())).toEqual([KIT_COPY.boardTitle, CALL, KIT_COPY.boardReturned, "401", KIT_COPY.boardExpected, "401", KIT_COPY.boardPassed]);
    expect(within(region()).getByTestId("board-returned").className).not.toContain(styles.wrong);
    expect(within(region()).getByText(KIT_COPY.boardPassed).className).toContain(styles.passed);
  });

  it("not yet: the returned value in the tag's red, directly above Expected, and the kit's NOT YET stamp", () => {
    render(<ResultsBoard board={BOARDS.notYet} />);
    const board = within(region());
    expect(board.getByTestId("board-returned").className).toContain(styles.wrong);
    expect(board.getByText(KIT_COPY.boardReturned).parentElement?.nextElementSibling).toBe(board.getByText(KIT_COPY.boardExpected).parentElement);
    expect(board.getByText(KIT_COPY.notYet).className).toContain(styles["not-yet"]);
  });

  it("compile error: the call line and the NOT YET stamp, no rows, since nothing ran", () => {
    render(<ResultsBoard board={BOARDS.compileError} />);
    expect(texts(region())).toEqual([KIT_COPY.boardTitle, CALL, KIT_COPY.notYet]);
    expect(region().querySelector("dl")).toBeNull();
  });

  it("threw or time limit: Nothing returned as a word, the expected value and the NOT YET stamp", () => {
    render(<ResultsBoard board={BOARDS.threw} />);
    expect(texts(region())).toEqual([KIT_COPY.boardTitle, CALL, KIT_COPY.boardReturned, KIT_COPY.boardNoValue, KIT_COPY.boardExpected, "401", KIT_COPY.notYet]);
    const returned = within(region()).getByTestId("board-returned");
    expect(returned.className).toContain(styles.word);
    expect(returned.className).not.toContain(styles.wrong);
  });

  it("no single right value: the Expected row is left off and its height kept", () => {
    render(<ResultsBoard board={BOARDS.noSingleValue} />);
    expect(texts(region())).toEqual([KIT_COPY.boardTitle, "tests(4)", KIT_COPY.boardReturned, '"0:0 3:0 4:1"', KIT_COPY.boardPassed]);
    expect(region().querySelector("dl")?.className).toContain(styles.short);
  });
});

describe("the board on the kit screen", () => {
  const base: KitScreenProps = {
    island: { id: "home-farm", kicker: "Island 01", name: "Home Farm" },
    objective: { objective: "Count the full baskets, then the exact number.", hints: [], hintsOpen: 1, onNextHint: () => undefined, hintOpen: false, onHintToggle: () => undefined },
    level: null,
    coins: null,
    crops: null,
    sky: { open: false, onToggle: () => undefined, time: "golden", onTime: () => undefined, cycle: false, onCycle: () => undefined, weather: "clear", onWeather: () => undefined },
    sound: { muted: false, onToggle: () => undefined },
    code: { fileName: "Strategy.java", tag: null, code: "public class Strategy {}", status: { text: "Ready", kind: "idle" }, folded: false, onFoldChange: () => undefined },
    run: { state: "idle", onRun: () => undefined },
    results: { open: false, rows: [], xp: null, onAgain: () => undefined, onClose: () => undefined },
    view: { onTour: () => undefined, onReset: () => undefined },
  };

  it("draws no board for a drone challenge (none given)", () => {
    const { container } = render(<KitScreen {...base} />);
    expect(container.querySelector('[data-kit-part="board"]')).toBeNull();
  });

  it("stands the board at the bottom left: after the pass sheet, outside the top bar", () => {
    const { container } = render(<KitScreen {...base} board={BOARDS.notYet} />);
    expect(container.querySelector("header")?.contains(region())).toBe(false);
    expect(region().previousElementSibling?.getAttribute("data-kit-part")).toBe("results");
  });

  it("the clipboard hangs below the task sign only where the two would touch (1024: the sign ends before it begins)", () => {
    const place = (signRight: number, dockLeft: number) =>
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
        if (this.dataset.kitPart === "objective") return new DOMRect(16, 95, signRight - 16, 120);
        if (this.dataset.kitDock !== undefined) return new DOMRect(dockLeft, 92, 440, 553);
        return new DOMRect(0, 0, 0, 0);
      });
    const signBottom = () => {
      const { container, unmount } = render(<KitScreen {...base} />);
      const value = container.querySelector<HTMLElement>("[data-kit-root]")!.style.getPropertyValue("--sign-bottom");
      unmount();
      return value;
    };
    const small = place(428, 584);
    expect(signBottom()).toBe("0px");
    small.mockRestore();
    const wide = place(843, 832);
    expect(signBottom()).toBe("231px");
    wide.mockRestore();
    const touching = place(575, 584);
    expect(signBottom()).toBe("231px");
    touching.mockRestore();
  });
});

describe("resultsBoard.module.css", () => {
  const css = readFileSync(path.join(process.cwd(), "components/screens/kit/resultsBoard.module.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

  it("keeps to the kit's materials: no glass, no blur, no soft shadows", () => {
    expect(css).not.toMatch(/backdrop-filter|blur\(/);
    for (const shadow of css.match(/box-shadow:[^;]+/g) ?? []) {
      for (const layer of shadow.replace("box-shadow:", "").split(",")) {
        const lengths = layer.trim().split(/\s+/).filter((part) => /^-?\d/.test(part));
        expect(lengths[2] ?? "0", `blur in "${layer.trim()}"`).toMatch(/^0(px)?$/);
      }
    }
  });

  it("has no motion, so it needs no reduced-motion version", () => {
    expect(css).not.toMatch(/transition|animation/);
  });

  it("sets no text under 14 px, small windows included", () => {
    const sizes = [...css.matchAll(/font-size:\s*(\d+(?:\.\d+)?)px/g)].map((match) => Number(match[1]));
    expect(sizes.length).toBeGreaterThan(0);
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(14);
  });
});
