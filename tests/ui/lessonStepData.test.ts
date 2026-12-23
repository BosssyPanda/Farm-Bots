import { describe, expect, it } from "vitest";
import { islandLessons } from "@/lib/ui/islandLessons";
import { partOf, programWith, type LessonStep } from "@/lib/ui/lessonSteps";

const HOME_FARM = await islandLessons("home-farm");
const STEPS: readonly LessonStep[] = Object.values(HOME_FARM).flatMap((lesson) => lesson.steps);
const SERVER = STEPS.filter((step) => step.server !== null);

describe("every Home Farm step loads", () => {
  it("74 steps with the 12 second examples, 26 of them server-run (12 Tweak, 2 Fix, 12 Write), and every peg has its step", () => {
    expect(STEPS).toHaveLength(74);
    expect(SERVER).toHaveLength(26);
    expect(SERVER.filter((s) => s.kind === "tweak")).toHaveLength(12);
    expect(SERVER.filter((s) => s.kind === "fix")).toHaveLength(2);
    expect(SERVER.filter((s) => s.kind === "write")).toHaveLength(12);
    for (const lesson of Object.values(HOME_FARM)) expect(lesson.pegs.map((p) => p.id)).toEqual(lesson.steps.map((s) => s.id));
  });

  it("every server step has a valid region inside its file, and the hints it needs", () => {
    for (const step of SERVER) {
      const server = step.server!;
      const lines = server.source.split("\n");
      const { region } = server;
      if (region.kind === "token") {
        const line = lines[region.line - 1];
        expect(line, step.id).toBeDefined();
        expect(region.column + region.length, step.id).toBeLessThanOrEqual(line!.length);
        expect(partOf(server.source, region).length, step.id).toBe(region.length);
      } else if (region.kind === "lines") {
        expect(region.firstLine, step.id).toBeGreaterThanOrEqual(1);
        expect(region.lastLine, step.id).toBeLessThanOrEqual(lines.length);
        expect(partOf(server.source, region).trim(), step.id).toBe("");
      }
      expect(server.hints.length, step.id).toBe(step.kind === "tweak" ? 1 : 3);
      expect(server.shown, step.id).not.toBe("");
      expect(step.kind === "fix" ? server.symptom : null, step.id).toBe(step.kind === "fix" ? server.symptom : null);
      if (step.kind === "fix") expect(server.symptom, step.id).not.toBeNull();
    }
  });

  it("in every Write step of the 9 islands the note is locked and the player's own line under it is empty, indented like the note", async () => {
    let seen = 0;
    for (const island of ["home-farm", "market-town", "clockwork-workshop", "harbor-warehouse", "archive-tower", "signal-lighthouse", "windmill-works", "hedge-maze", "observatory"] as const) {
      for (const lesson of Object.values(await islandLessons(island))) {
        for (const step of lesson.steps.filter((each) => each.kind === "write" && each.server !== null)) {
          const { source, region } = step.server!;
          if (region.kind !== "lines") throw new Error(`${step.id} has no lines`);
          const rows = source.split("\n");
          const note = rows[region.firstLine - 2]!;
          expect(region.lastLine, step.id).toBe(region.firstLine);
          expect(note.trim().startsWith("//"), step.id).toBe(true);
          expect(partOf(source, region), step.id).toBe(/^\s*/.exec(note)![0]);
          // Typed code is a line of its own, never behind the note.
          expect(programWith(source, region, "x = 1;").split("\n")[region.firstLine - 1], step.id).toBe("x = 1;");
          seen += 1;
        }
      }
    }
    expect(seen).toBe(98);
  });

  it("an unedited part gives the scaffold back, byte for byte", () => {
    for (const step of SERVER) {
      const { source, region } = step.server!;
      expect(programWith(source, region, partOf(source, region)), step.id).toBe(region.kind === "all" ? source.replace(/\n+$/, "") + (source.endsWith("\n") ? "\n" : "") : source);
    }
  });

  it("the region never leaks an edit into locked code: any text in the part leaves the text outside it alone", () => {
    for (const step of SERVER) {
      const { source, region } = step.server!;
      if (region.kind === "all") continue;
      for (const part of ["x", "a\nb\nc", "", "   \t"]) {
        if (region.kind === "token" && /\n/.test(part)) continue;
        const program = programWith(source, region, part);
        if (region.kind === "token") {
          const start = source.split("\n").slice(0, region.line - 1).join("\n").length + (region.line > 1 ? 1 : 0) + region.column;
          expect(program.slice(0, start), step.id).toBe(source.slice(0, start));
          expect(program.slice(start + part.length), step.id).toBe(source.slice(start + region.length));
        } else {
          const lines = source.split("\n");
          const before = region.firstLine === 1 ? "" : lines.slice(0, region.firstLine - 1).join("\n") + "\n";
          const after = lines.slice(region.lastLine).join("\n");
          expect(program.startsWith(before), step.id).toBe(true);
          expect(program.endsWith(after), step.id).toBe(true);
        }
      }
    }
  });

  it("Show me's answer is a working program: the part replaced by the shown text gives the engine's reference text", () => {
    const tweak = STEPS.find((s) => s.id === "B1.1.1/tweak")!;
    expect(programWith(tweak.server!.source, tweak.server!.region, tweak.server!.shown)).toContain("return size - 1;");
    const write = STEPS.find((s) => s.id === "B1.1.1/write")!;
    expect(programWith(write.server!.source, write.server!.region, write.server!.shown)).toContain('return (size - 1) + ":0 " + size + ":1";\n    }\n}\n');
  });
});
