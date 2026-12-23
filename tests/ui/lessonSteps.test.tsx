// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { checkBlank, checkFill, checkPredict, solvedOnTry, splitBlanks } from "@/components/screens/lesson/lessonCheck";
import { Choices, ResultLines } from "@/components/screens/lesson/LessonSheet";
import { LessonCode } from "@/components/screens/lesson/LessonCode";
import { islandLessons } from "@/lib/ui/islandLessons";
import type { LessonBlank } from "@/lib/ui/lessonSteps";

const BLANKS: readonly LessonBlank[] = [
  { accepted: ["moveEast"], wrong: [{ form: "moveSouth", reason: "South goes down a row." }], otherwise: "Bossy needs a move here." },
  { accepted: ["CARROT"], wrong: [{ form: "carrot", reason: "Crop names are written in capitals." }], otherwise: "Name the crop." },
];

describe("answer checking", () => {
  it("Predict is right only on the keyed index", () => {
    expect(checkPredict(2, 2).right).toBe(true);
    expect(checkPredict(1, 2).right).toBe(false);
  });
  it("a Fill blank is exact and case-sensitive, trimmed at both ends", () => {
    expect(checkBlank(BLANKS[1]!, "  CARROT ").right).toBe(true);
    expect(checkBlank(BLANKS[1]!, "carrot")).toMatchObject({ right: false, line: "Crop names are written in capitals." });
    expect(checkBlank(BLANKS[1]!, "WHEAT")).toMatchObject({ right: false, line: "Name the crop." });
    expect(checkBlank(BLANKS[1]!, "")).toMatchObject({ right: false, line: "Name the crop." });
  });
  it("a blank that differs only in capitals gets the approved capitals line (founder, 2026-12-22)", () => {
    expect(checkBlank(BLANKS[0]!, "MoveEast")).toMatchObject({ right: false, line: "Java is exact about capital letters." });
    expect(checkBlank(BLANKS[0]!, "MOVEEAST")).toMatchObject({ right: false, line: "Java is exact about capital letters." });
  });
  it("brackets, a dot or a semicolon around an accepted name get the approved name-only line", () => {
    for (const typed of ["moveEast()", "moveEast;", ".moveEast", "(moveEast)", "[moveEast]", "{moveEast}", "moveEast().", " moveEast(); "]) {
      expect(checkBlank(BLANKS[0]!, typed), typed).toMatchObject({ right: false, line: "The brackets are already in the code. Type only the name." });
    }
  });
  it("a listed wrong form keeps its own reason, and any other text gets the blank's otherwise line", () => {
    expect(checkBlank(BLANKS[1]!, "carrot")).toMatchObject({ line: "Crop names are written in capitals." });
    expect(checkBlank(BLANKS[0]!, "moveSouth")).toMatchObject({ line: "South goes down a row." });
    expect(checkBlank(BLANKS[0]!, "moveWest()")).toMatchObject({ line: "Bossy needs a move here." });
    expect(checkBlank(BLANKS[0]!, "()")).toMatchObject({ line: "Bossy needs a move here." });
    expect(checkBlank(BLANKS[0]!, "")).toMatchObject({ line: "Bossy needs a move here." });
  });
  it("a listed wrong form wins over the capitals and bracket lines", () => {
    const blank: LessonBlank = { accepted: ["equals"], wrong: [{ form: "equals()", reason: "Write only the name." }, { form: "Equals", reason: "Listed first." }], otherwise: "x" };
    expect(checkBlank(blank, "equals()").line).toBe("Write only the name.");
    expect(checkBlank(blank, "Equals").line).toBe("Listed first.");
    expect(checkBlank(blank, "EQUALS").line).toBe("Java is exact about capital letters.");
  });
  it("spaces count only where Java needs them, as docs/content/steps.md promises", () => {
    const next: LessonBlank = { accepted: ["mid + 1", "1 + mid"], wrong: [{ form: "mid - 1", reason: "That goes back." }], otherwise: "x" };
    for (const typed of ["mid+1", "mid +1", " mid  +  1 ", "1+mid"]) expect(checkBlank(next, typed), typed).toMatchObject({ right: true });
    expect(checkBlank(next, "mid-1")).toMatchObject({ right: false, line: "That goes back." });
    expect(checkBlank(next, "MID+1")).toMatchObject({ right: false, line: "Java is exact about capital letters." });
    const step: LessonBlank = { accepted: ["i++", "i += 1", "i = i + 1"], wrong: [], otherwise: "x" };
    for (const typed of ["i=i+1", "i+=1", "i ++"]) expect(checkBlank(step, typed), typed).toMatchObject({ right: true });
    for (const typed of ["i+ +", "i + = 1"]) expect(checkBlank(step, typed), typed).toMatchObject({ right: false });
    const made: LessonBlank = { accepted: ["new int[5]", "a && !b", '"no rain"'], wrong: [], otherwise: "x" };
    for (const typed of ["new int [ 5 ]", "a&&!b"]) expect(checkBlank(made, typed), typed).toMatchObject({ right: true });
    for (const typed of ["newint[5]", "a & & !b", '"norain"']) expect(checkBlank(made, typed), typed).toMatchObject({ right: false });
  });
  it("Fill is right only when every blank is", () => {
    expect(checkFill(BLANKS, ["moveEast", "CARROT"]).right).toBe(true);
    const wrong = checkFill(BLANKS, ["moveSouth", "CARROT"]);
    expect(wrong.right).toBe(false);
    expect(wrong.blanks.map((b) => b.right)).toEqual([false, true]);
    expect(wrong.blanks[0]?.line).toBe("South goes down a row.");
  });
  it("the try number is the wrong checks plus one", () => {
    expect(solvedOnTry(0)).toBe(1);
    expect(solvedOnTry(2)).toBe(3);
  });
  it("splits 8-underscore blanks in reading order across lines", () => {
    const rows = splitBlanks("drone.________();\ndrone.plant(Crop.________);");
    expect(rows[0]?.map((p) => p.kind)).toEqual(["text", "blank", "text"]);
    expect(rows[1]?.find((p) => p.kind === "blank")).toEqual({ kind: "blank", index: 1 });
  });
});

describe("the step panel", () => {
  it("Choices marks the struck and the right choice, and reports a pick", () => {
    const onPick = vi.fn();
    render(
      <Choices question="Where?" choices={[{ text: "(0, 0)", slip: "a" }, { text: "(1, 0)", slip: "b" }, { text: "(2, 0)", slip: null }]} picked={null} struck={[1]} right={2} onPick={onPick} />,
    );
    expect(screen.getByRole("button", { name: "(1, 0), Not yet" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "(2, 0), Right" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "(0, 0)" }));
    expect(onPick).not.toHaveBeenCalled();
  });
  it("Choices lets an open choice be picked while unsolved", () => {
    const onPick = vi.fn();
    render(<Choices question="Where?" choices={[{ text: "(0, 0)", slip: "a" }, { text: "(2, 0)", slip: null }]} picked={null} struck={[]} right={null} onPick={onPick} />);
    fireEvent.click(screen.getByRole("button", { name: "(2, 0)" }));
    expect(onPick).toHaveBeenCalledWith(1);
  });
  it("ResultLines shows the tag, the line and the XP chip", () => {
    render(<ResultLines lines={[{ kind: "bad", text: "(1, 0) You counted 1 move." }, { kind: "ok", text: "(2, 0) is right.", xp: 2 }, { kind: "info", text: "Line 1 is running." }]} />);
    expect(screen.getByText("Not yet")).toBeTruthy();
    expect(screen.getByText("Right")).toBeTruthy();
    expect(screen.getByText("Not graded")).toBeTruthy();
    expect(screen.getByText("+2 XP")).toBeTruthy();
  });
  it("LessonCode draws one labelled input per blank and reports typing", () => {
    const onChange = vi.fn();
    render(
      <LessonCode fileName="Strategy.java" code={"drone.________();\ndrone.plant(Crop.________);"} litLine={null} blanks={{ defs: BLANKS, values: ["", ""], states: ["open", "bad"], locked: false, attention: false, onChange, onEnter: () => undefined }} />,
    );
    const inputs = screen.getAllByRole("textbox");
    expect(inputs).toHaveLength(2);
    expect(inputs[1]).toHaveAttribute("aria-invalid", "true");
    fireEvent.change(inputs[0]!, { target: { value: "moveEast" } });
    expect(onChange).toHaveBeenCalledWith(0, "moveEast");
  });
  it("Enter goes to the next empty blank, and presses Check once every blank is filled (owner pick 2026-12-24)", () => {
    const onEnter = vi.fn();
    const at = (values: readonly string[]) => (
      <LessonCode fileName="Strategy.java" code={"drone.________();\ndrone.plant(Crop.________);"} litLine={null} blanks={{ defs: BLANKS, values, states: ["open", "open"], locked: false, attention: true, onChange: () => undefined, onEnter }} />
    );
    const { rerender } = render(at(["moveEast", ""]));
    const [first, second] = screen.getAllByRole("textbox") as [HTMLElement, HTMLElement];
    fireEvent.keyDown(first, { key: "Enter" });
    expect(second).toHaveFocus();
    // The only empty one: Enter waits for its word.
    fireEvent.keyDown(second, { key: "Enter" });
    expect(onEnter).not.toHaveBeenCalled();
    rerender(at(["moveEast", "CARROT"]));
    fireEvent.keyDown(second, { key: "Enter", shiftKey: true });
    expect(onEnter).not.toHaveBeenCalled();
    fireEvent.keyDown(second, { key: "Enter" });
    expect(onEnter).toHaveBeenCalledTimes(1);
    // Back in the first blank with the last one emptied: on to the last one.
    rerender(at(["", "CARROT"]));
    fireEvent.keyDown(second, { key: "Enter" });
    expect(first).toHaveFocus();
  });

  it("a file that opens with a filled blank puts the cursor into the empty one", () => {
    render(<LessonCode fileName="Barn.java" code={"drone.________();\ndrone.plant(Crop.________);"} litLine={null} blanks={{ defs: BLANKS, values: ["moveEast", ""], states: ["open", "open"], locked: false, attention: true, onChange: () => undefined, onEnter: () => undefined }} />);
    expect(screen.getAllByRole("textbox")[1]).toHaveFocus();
  });

  it("LessonCode lights the named line", () => {
    const { container } = render(<LessonCode fileName="Strategy.java" code={"a();\nb();"} litLine={2} blanks={null} />);
    expect(container.querySelector('[data-lit="true"]')?.getAttribute("data-line")).toBe("2");
  });
});

describe("what to click (founder answer line 180)", () => {
  it("Choices rings the choices while none is picked", () => {
    const { rerender } = render(<Choices question="Where?" choices={[{ text: "(0, 0)", slip: null }]} picked={null} struck={[]} right={null} onPick={() => undefined} attention />);
    expect(screen.getByRole("group")).toHaveAttribute("data-attention", "true");
    rerender(<Choices question="Where?" choices={[{ text: "(0, 0)", slip: null }]} picked={0} struck={[]} right={null} onPick={() => undefined} />);
    expect(screen.getByRole("group")).not.toHaveAttribute("data-attention");
  });

  it("a Fill step opens with the cursor in its first blank and rings only the empty ones", () => {
    render(
      <LessonCode
        fileName="Strategy.java"
        code={"drone.________();\ndrone.plant(Crop.________);"}
        litLine={null}
        blanks={{ defs: BLANKS, values: ["", "CARROT"], states: ["open", "open"], locked: false, attention: true, onChange: () => undefined, onEnter: () => undefined }}
      />,
    );
    const inputs = screen.getAllByRole("textbox");
    expect(inputs[0]).toHaveFocus();
    expect(inputs[0]).toHaveAttribute("data-attention", "true");
    expect(inputs[1]).not.toHaveAttribute("data-attention");
  });
});

describe("Bossy acts out a Watch (founder answer line 183)", () => {
  it("every Home Farm Watch step carries a replayable run whose frames line up with its lit lines", async () => {
    const watches = Object.values(await islandLessons("home-farm")).flatMap((lesson) => lesson.steps.filter((step) => step.kind === "watch"));
    expect(watches.length).toBe(24);
    for (const step of watches) {
      expect(step.run, step.id).not.toBeNull();
      expect(step.frameLines?.length, step.id).toBe(step.run?.frames.length);
      expect(step.frameLines?.filter((line) => line !== null), step.id).toEqual(step.lines);
    }
  });
});
