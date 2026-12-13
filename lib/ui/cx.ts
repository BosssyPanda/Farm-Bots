/** A class-name part: falsy parts are dropped, so conditions read inline. */
export type ClassPart = string | false | null | undefined;

/** Joins class names with single spaces, skipping falsy and empty parts. */
export function cx(...parts: readonly ClassPart[]): string {
  return parts.filter((part): part is string => typeof part === "string" && part.length > 0).join(" ");
}
