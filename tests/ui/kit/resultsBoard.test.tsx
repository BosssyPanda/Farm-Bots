import { render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { KIT_COPY } from "@/components/screens/kit/copy";
import { KitScreen, type KitScreenProps } from "@/components/screens/kit/KitScreen";
import { ResultsBoard } from "@/components/screens/kit/ResultsBoard";
import type { KitBoard } from "@/lib/ui/kit/board";

const READY: KitBoard = { state: "ready", call: "fullBaskets(crops, basketSize)", returned: null, expected: null };
const PASSED: KitBoard = { state: "passed", call: "fullBaskets(401, 1)", returned: "401", expected: "401" };
const NOT_YET: KitBoard = { state: "not-yet", call: "fullBaskets(401, 1)", returned: "0", expected: "401" };
const NO_VALUE: KitBoard = { state: "not-yet", call: "fullBaskets(401, 1)", returned: null, expected: "401" };
const NO_SINGLE_VALUE: KitBoard = { state: "passed", call: "tests(4)", returned: "\"0:0 3:0 4:1\"", expected: null };

const boardRegion = (): HTMLElement => screen.getByRole("region", { name: KIT_COPY.boardTitle });

describe.each(["stage", "sheet"] as const)("ResultsBoard, %s", (variant) => {
  it("is a region named for the visible test, with the call as Java, what it returned and a not-yet stamp", () => {
    render(<ResultsBoard variant={variant} board={NOT_YET} />);
    const board = within(boardRegion());
    expect(board.getByText("fullBaskets(401, 1)")).toBeInTheDocument();
    expect(board.getByText(KIT_COPY.boardReturned)).toBeInTheDocument();
    expect(board.getByTestId("board-returned")).toHaveTextContent(/^0$/);
    expect(board.getByText(KIT_COPY.boardNotYet)).toBeInTheDocument();
    expect(board.queryByText(KIT_COPY.boardPassed)).toBeNull();
  });

  it("writes Expected directly under Returned, so the two values read one above the other", () => {
    render(<ResultsBoard variant={variant} board={NOT_YET} />);
    const board = within(boardRegion());
    const returned = board.getByText(KIT_COPY.boardReturned).parentElement;
    const expected = board.getByText(KIT_COPY.boardExpected).parentElement;
    expect(returned?.nextElementSibling).toBe(expected);
    expect(board.getByTestId("board-expected")).toHaveTextContent(/^401$/);
  });

  it("stamps a pass", () => {
    render(<ResultsBoard variant={variant} board={PASSED} />);
    const board = within(boardRegion());
    expect(board.getByTestId("board-returned")).toHaveTextContent(/^401$/);
    expect(board.getByTestId("board-expected")).toHaveTextContent(/^401$/);
    expect(board.getByText(KIT_COPY.boardPassed)).toBeInTheDocument();
    expect(board.queryByText(KIT_COPY.boardNotYet)).toBeNull();
  });

  it("before a run shows the method, an empty returned value and no stamp", () => {
    render(<ResultsBoard variant={variant} board={READY} />);
    const board = within(boardRegion());
    expect(board.getByText("fullBaskets(crops, basketSize)")).toBeInTheDocument();
    expect(board.getByTestId("board-returned")).toHaveTextContent(/^$/);
    expect(board.queryByText(KIT_COPY.boardExpected)).toBeNull();
    expect(board.queryByText(KIT_COPY.boardPassed)).toBeNull();
    expect(board.queryByText(KIT_COPY.boardNotYet)).toBeNull();
  });

  it("says so when the method did not return", () => {
    render(<ResultsBoard variant={variant} board={NO_VALUE} />);
    expect(within(boardRegion()).getByTestId("board-returned")).toHaveTextContent(KIT_COPY.boardNoValue);
  });

  it("draws no Expected line when there is no single right value", () => {
    const { container } = render(<ResultsBoard variant={variant} board={NO_SINGLE_VALUE} />);
    expect(container.textContent).not.toMatch(/expected/i);
    expect(within(boardRegion()).getByTestId("board-returned")).toHaveTextContent('"0:0 3:0 4:1"');
  });
});

describe("the board on the kit screen", () => {
  const base: KitScreenProps = {
    island: { kicker: "Island 01", name: "Home Farm" },
    objective: { objective: "Count the full baskets, then the exact number.", hint: null, hintOpen: false, onHintToggle: () => undefined },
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

  it("shows nothing new with the switch off", () => {
    const { container } = render(<KitScreen {...base} />);
    expect(container.querySelector('[data-kit-part="board"]')).toBeNull();
  });

  it("clips the sheet under the goal ticket", () => {
    render(<KitScreen {...base} board={{ variant: "sheet", board: PASSED }} />);
    const ticket = screen.getByRole("group", { name: `Goal: ${base.objective.objective}` });
    expect(ticket.parentElement?.lastElementChild).toBe(boardRegion());
    expect(boardRegion()).toHaveAttribute("data-board", "sheet");
  });

  it("stands the board on the stage, outside the top bar", () => {
    const { container } = render(<KitScreen {...base} board={{ variant: "stage", board: NOT_YET }} />);
    expect(boardRegion()).toHaveAttribute("data-board", "stage");
    expect(container.querySelector("header")?.contains(boardRegion())).toBe(false);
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
});
