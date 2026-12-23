import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FixNote } from "@/components/screens/kit/FixNote";
import { CodeLines, MarkedTokens } from "@/components/screens/kit/CodeClipboard";
import { applyRun } from "@/lib/game/progress";
import { catalogRegistry } from "@/lib/game/catalogRegistry";
import { createEmptySave } from "@/lib/save/schema";
import { askStanding, clearFix, fixSentences, fixesStanding, showAsk, showFixes, useFixStore, withWord } from "@/lib/ui/kit/fixState";
import { partFrom, partOf, programWith, type StepRegion } from "@/lib/ui/lessonSteps";

afterEach(() => clearFix());

const FIX = { file: "Strategy.java", line: 2, col: 7, endCol: 14, from: "movEast", to: "moveEast" };
const REPAIRED = "drone.plant(Crop.WHEAT);\ndrone.moveEast();";

describe("autocorrect on the screen: what stands, and for how long", () => {
  it("marks and the note stand only while the text is the repaired text: the first key press takes them off", () => {
    showFixes("first-sprout", [FIX], { "Strategy.java": REPAIRED });
    const shown = useFixStore.getState().shown;
    expect(fixesStanding(shown, "first-sprout", "Strategy.java", REPAIRED)).toEqual([FIX]);
    expect(fixSentences(shown, "first-sprout", [{ name: "Strategy.java", content: REPAIRED }])).toEqual(["Small typo fixed in line 2: movEast is now moveEast."]);
    const typed = `${REPAIRED} `;
    expect(fixesStanding(shown, "first-sprout", "Strategy.java", typed)).toEqual([]);
    expect(fixSentences(shown, "first-sprout", [{ name: "Strategy.java", content: typed }])).toEqual([]);
    expect(fixesStanding(shown, "another-challenge", "Strategy.java", REPAIRED)).toEqual([]);
  });

  it("the question stands only while the typed text is unchanged; typing closes it", () => {
    const ask = { file: "Strategy.java", line: 2, col: 7, endCol: 14, from: "moveEst", options: ["moveEast", "moveWest"] as const };
    const typed = "drone.plant(Crop.WHEAT);\ndrone.moveEst();";
    showAsk("first-sprout", ask, typed);
    const shown = useFixStore.getState().shown;
    expect(askStanding(shown, "first-sprout", [{ name: "Strategy.java", content: typed }])?.text).toBe("Line 2: did you mean moveEast or moveWest?");
    expect(askStanding(shown, "first-sprout", [{ name: "Strategy.java", content: `${typed}x` }])).toBeNull();
  });

  it("puts the chosen word in at the asked place, and nowhere else", () => {
    const ask = { line: 2, col: 7, endCol: 14 };
    expect(withWord("drone.plant(Crop.WHEAT);\ndrone.moveEst();", ask, "moveEast")).toBe("drone.plant(Crop.WHEAT);\ndrone.moveEast();");
  });
});

describe("the note component", () => {
  it("says the repairs in a polite status, and shows nothing when there is nothing to say", () => {
    const { container, rerender } = render(<FixNote lines={["Small typo fixed in line 2: movEast is now moveEast."]} ask={null} onPick={() => undefined} />);
    expect(screen.getByText("Small typo fixed in line 2: movEast is now moveEast.")).toBeTruthy();
    expect(screen.getByText("Small typo fixed in line 2: movEast is now moveEast.").getAttribute("aria-live")).toBe("polite");
    rerender(<FixNote lines={[]} ask={null} onPick={() => undefined} />);
    expect(container.querySelector("[data-kit-part='fixNote']")?.className).toMatch(/empty/);
  });

  it("asks with exactly the 2 words as buttons, focus on the first, and a press hands the word on", async () => {
    const onPick = vi.fn();
    render(<FixNote lines={[]} ask={{ text: "Line 2: did you mean moveEast or moveWest?", options: ["moveEast", "moveWest"] }} onPick={onPick} />);
    const buttons = screen.getAllByRole("button");
    expect(buttons.map((button) => button.textContent)).toEqual(["moveEast", "moveWest"]);
    await waitFor(() => expect(buttons[0]).toHaveFocus());
    fireEvent.click(buttons[1]);
    expect(onPick).toHaveBeenCalledWith("moveWest");
  });
});

describe("the player's part of a repaired program", () => {
  const source = "class A {\n  void m() {\n    drone.plant();\n    drone.movEast();\n  }\n}\n";
  const lines: StepRegion = { kind: "lines", firstLine: 3, lastLine: 4 };
  const token: StepRegion = { kind: "token", line: 4, column: 10, length: 7 };

  it("takes a block or a token back out where it stood", () => {
    const repaired = source.replace("movEast", "moveEast");
    expect(partFrom(source, lines, repaired)).toBe("    drone.plant();\n    drone.moveEast();");
    expect(partFrom(source, token, repaired)).toBe("moveEast");
    expect(partFrom(source, { kind: "all" }, repaired)).toBe(repaired.replace(/\n+$/, ""));
  });

  it("is programWith's inverse on text that was not repaired", () => {
    for (const region of [lines, token, { kind: "all" } as StepRegion]) {
      expect(partFrom(source, region, programWith(source, region, partOf(source, region)))).toBe(partOf(source, region));
    }
  });

  it("keeps every line the player wrote, also when they are more or fewer than the block had at the start", () => {
    const one: StepRegion = { kind: "lines", firstLine: 4, lastLine: 4 };
    for (const part of ["    drone.moveEast();", "    drone.moveEast();\n    drone.plant();\n    drone.moveEast();", ""]) {
      expect(partFrom(source, one, programWith(source, one, part))).toBe(part);
      expect(partFrom(source, lines, programWith(source, lines, part))).toBe(part);
    }
  });
});

describe("a reply that only asks is not a run of the player's", () => {
  it("counts for nothing: no wrong run, no typo run", () => {
    const save = { ...createEmptySave("t", 1), unlocks: { ids: [], fieldLevel: 0, islands: catalogRegistry.islands.map((island) => island.id) } };
    const reply = { v: 2, runId: null, objectiveId: "name-scan", status: "compile_error", diagnostics: [], run: null, verdict: null, meta: { engineHash: "", elapsedMs: 1, frameBytes: 0 }, ask: { file: "Strategy.java", line: 1, col: 1, endCol: 3, from: "ab", options: ["ac", "ad"] } };
    const request = { mode: "run" as const, objectiveId: "name-scan", wrapper: "strategy-body" as const, files: [{ name: "Strategy.java", content: "x" }] };
    const result = applyRun(save, catalogRegistry, request, reply, 5, 0);
    expect(result.change).toEqual({ kind: "ignored", reason: "asked" });
    expect(result.save).toBe(save);
  });
});

describe("the yellow mark in every place the text is drawn", () => {
  it("MarkedTokens puts the repaired columns on the yellow class and leaves the rest as it is", () => {
    const { container } = render(<MarkedTokens text="drone.moveEast();" ranges={[{ col: 7, endCol: 15 }]} />);
    const marked = container.querySelector("[class*='fixed-word']");
    expect(marked?.textContent).toBe("moveEast");
    expect(container.textContent).toBe("drone.moveEast();");
  });

  it("CodeLines (the view before the editor loads) marks the word and its line", () => {
    const { container } = render(<CodeLines code={"a();\ndrone.moveEast();"} marked={[]} fixMarks={[{ line: 2, col: 7, endCol: 15 }]} />);
    expect(container.querySelector("[class*='fixed-word']")?.textContent).toBe("moveEast");
    expect(container.querySelectorAll("li")[1]?.className).toMatch(/ln-fixed/);
    expect(container.querySelectorAll("li")[0]?.className).not.toMatch(/ln-fixed/);
  });
});
