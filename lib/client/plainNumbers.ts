/**
 * A long in a result as a plain number: the engine writes results as Java literals, so a long ends with L, "returned 13L", a letter
 * no lesson explains. Shown text only; what is compared stays the literal. Pure.
 */
export function plainNumbers(text: string): string {
  return text.replace(/(?<![\w.])(-?\d+)L\b/g, "$1");
}
