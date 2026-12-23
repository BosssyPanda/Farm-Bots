/**
 * Which of javac's complaints is the mistake itself. javac tells them file by file, so a method that is broken in Tank.java comes after
 * the line of Strategy.java that misses it: "cannot find symbol" in one file is a result of a line in another that Java could not read.
 * Pure.
 */
import type { Diagnostic } from "@/lib/runner/contract";

const BROKEN_LINE = /^compiler\.err\.(?:expected\d?|illegal\.start\.of\.\w+|missing\.meth\.body\.or\.decl\.abstract|premature\.eof|not\.stmt|else\.without\.if|orphaned|invalid\.meth\.decl\.ret\.type\.req)$/;

/** The first complaint with a place, or, when that one only misses a name, the first line of another file that Java could not read. */
export function firstMistake(diagnostics: readonly Diagnostic[]): Diagnostic | undefined {
  const placed = diagnostics.filter((each) => each.file !== null && each.line > 0);
  const first = placed[0];
  if (first === undefined) return undefined;
  const broken = placed.find((each) => BROKEN_LINE.test(each.code));
  if (broken === undefined || broken === first) return first;
  return broken.code === "compiler.err.missing.meth.body.or.decl.abstract" || (first.code.startsWith("compiler.err.cant.resolve") && broken.file !== first.file) ? broken : first;
}
