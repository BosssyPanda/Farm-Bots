// @vitest-environment node
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SQL_NOTE } from "@/components/screens/sql/copy";
import { codeInNote, codeInNoteLine, JAVA_NOTE } from "@/lib/client/codeInNote";
import { runNote } from "@/lib/client/runNote";
import type { RunResponseV2 } from "@/lib/runner/contract";
import { envelope, submission } from "./fixtures/runReplies";

const START = "// Plant wheat on (1, 0), (2, 0) and (3, 0).\n// drone.moveWest() moves Bossy 1 tile west.\ndrone.moveEast();\n";

describe("code behind a note sign", () => {
  it("is found behind, inside and in front of the words of the task's own note", () => {
    for (const row of [
      "// Plant wheat on (1, 0), (2, 0) and (3, 0). drone.plant(Crop.WHEAT);",
      "// Plant wheat on drone.plant(Crop.WHEAT); (1, 0), (2, 0) and (3, 0).",
      "//drone.plant(Crop.WHEAT); Plant wheat on (1, 0), (2, 0) and (3, 0).",
      "// Plant wheat on (1, 0), (2, 0) and (3, 0). drone.plant(Crop.WHEAT)",
      "// Plant wheat on (1, 0), (2, 0) and (3, 0). int total = 0",
      "// drone.plant(Crop.WHEAT);",
    ]) {
      expect(codeInNote(START.replace("// Plant wheat on (1, 0), (2, 0) and (3, 0).", row), START, JAVA_NOTE), row).toBe(1);
    }
    expect(codeInNoteLine(`${START}    // drone.plant(Crop.WHEAT);\n`, START, JAVA_NOTE)).toBe("Line 4 starts with //, so Java skips it. Put your code on a new line.");
  });

  it("is not seen in the task's own notes, in words of the player's own, or in code with a note behind it", () => {
    for (const now of [START, `${START}drone.plant(Crop.WHEAT);\n`, `${START}// now the next tile\n`, `${START}drone.plant(Crop.WHEAT); // drone.plant(Crop.CORN);\n`, START.replace("1 tile west.", "1 tile west!"), START.replace("Plant wheat", "Plant the wheat")]) {
      expect(codeInNote(now, START, JAVA_NOTE), now).toBeNull();
    }
  });

  it("a player's own notes about the code are right as they are, also with a compile mistake or a crash", () => {
    for (const note of ["moisture = what the scan reads; below 30 is dry", "then use drone.scan() on every tile", "scan() reads the tile", "x = 3 (see the task)", "first plant, then move;", "the loop runs 3 times", "repeat until i = the last one"]) {
      expect(codeInNote(`${START}// ${note}\n`, START, JAVA_NOTE), note).toBeNull();
    }
    for (const code of ["return total;", "for (int i = 0; i < 3; i++) {", "}", "count++", "total = total + 1", "ArrayList<String> names = new ArrayList<>();", 'String text = "one two three four";', "if (total > 3)", "public int half(int number) {", "int total;"]) {
      expect(codeInNote(`${START}// ${code}\n`, START, JAVA_NOTE), code).toBe(4);
    }
  });

  it("is not said again once the same code also stands on a line of its own", () => {
    const inNote = START.replace("(3, 0).", "(3, 0). drone.plant(Crop.WHEAT);");
    expect(codeInNote(inNote, START, JAVA_NOTE)).toBe(1);
    expect(codeInNote(`${inNote}drone.plant(Crop.WHEAT);\n`, START, JAVA_NOTE)).toBeNull();
    // A line the task handed over does not count as the player's.
    const moved = START.replace("(3, 0).", "(3, 0). drone.moveEast();");
    expect(codeInNote(moved, START, JAVA_NOTE)).toBe(1);
    expect(codeInNote(`${moved}drone.moveEast();\n`, START, JAVA_NOTE)).toBeNull();
  });

  it("works for a query behind --", () => {
    const notes = "-- Show the name of every patch with more than 10 acres.\n-- Use 3 lines: SELECT, FROM and WHERE.\n";
    expect(codeInNote(notes, notes, SQL_NOTE)).toBeNull();
    expect(codeInNoteLine(notes.replace("WHERE.", "WHERE. SELECT name"), notes, SQL_NOTE)).toBe("Line 2 starts with --, so SQL skips it. Put your query on a new line.");
    expect(codeInNote(`${notes}SELECT name\nFROM patch`, notes, SQL_NOTE)).toBeNull();
  });

  it("in every Java challenge: the first line the player has to add, typed behind the last note, is found", () => {
    const root = join(process.cwd(), "content/islands");
    const missed: string[] = [];
    let seen = 0;
    for (const island of readdirSync(root)) {
      const folder = join(root, island, "objectives");
      if (!existsSync(folder)) continue;
      for (const name of readdirSync(folder)) {
        for (const file of readdirSync(join(folder, name, "solution"))) {
          const start = readFileSync(join(folder, name, "starter", file), "utf8");
          const rows = start.split("\n");
          const note = rows.findLastIndex((row) => row.trim().startsWith("//"));
          const has = new Set(rows.map((row) => row.trim()));
          const add = readFileSync(join(folder, name, "solution", file), "utf8").split("\n").map((row) => row.trim()).find((row) => !has.has(row) && !row.startsWith("//") && /[;(]/.test(row));
          if (note < 0 || add === undefined) continue;
          seen += 1;
          const now = rows.map((row, k) => (k === note ? `${row} ${add}` : row)).join("\n");
          if (codeInNote(now, start, JAVA_NOTE) !== note + 1) missed.push(`${name}/${file}: ${add}`);
        }
      }
    }
    expect(missed).toEqual([]);
    expect(seen).toBeGreaterThan(100);
  });

  it("the run's note says it first, when the run was not right; never with a compile mistake or without the start code", () => {
    const failed = envelope(submission(), { passed: false }) as unknown as RunResponseV2;
    const files = [{ name: "Strategy.java", content: START.replace("(3, 0).", "(3, 0). drone.plant(Crop.WHEAT);") }];
    const start = [{ name: "Strategy.java", content: START }];
    const said = runNote(failed, { files, start });
    expect(said.kind === "not-yet" && said.line).toBe("Line 1 starts with //, so Java skips it. Put your code on a new line. 16 of 20 hidden tests passed");
    const plain = runNote(failed, { files });
    expect(plain.kind === "not-yet" && plain.line).toBe("16 of 20 hidden tests passed");
    const readOnly = runNote(failed, { files: [{ ...files[0]!, readOnly: true }], start });
    expect(readOnly.kind === "not-yet" && readOnly.line).toBe("16 of 20 hidden tests passed");
  });
});
