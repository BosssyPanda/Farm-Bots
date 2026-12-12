/**
 * Field readers for validating fixture JSON once, at load (brief-common rule 6:
 * no silent fallbacks). Every failure names the file and the field path, e.g.
 * `progress.json: islands[2].conceptsDone must be an integer from 0 to 8, got 9`.
 */

export class FixtureError extends Error {
  constructor(file: string, path: string, problem: string) {
    super(`${file}: ${path} ${problem}`);
    this.name = "FixtureError";
  }
}

export interface FieldReader {
  readonly fail: (path: string, problem: string) => never;
  readonly record: (value: unknown, path: string) => Readonly<Record<string, unknown>>;
  readonly array: (value: unknown, path: string) => readonly unknown[];
  readonly string: (value: unknown, path: string) => string;
  readonly boolean: (value: unknown, path: string) => boolean;
  readonly integer: (value: unknown, path: string, min: number, max: number) => number;
  readonly oneOf: <T extends string | number>(value: unknown, options: readonly T[], path: string) => T;
}

const show = (value: unknown): string => JSON.stringify(value) ?? String(value);

export function fieldReader(file: string): FieldReader {
  const fail = (path: string, problem: string): never => {
    throw new FixtureError(file, path, problem);
  };
  return {
    fail,
    record: (value, path) =>
      typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Readonly<Record<string, unknown>>)
        : fail(path, `must be an object, got ${show(value)}`),
    array: (value, path) => (Array.isArray(value) ? value : fail(path, `must be an array, got ${show(value)}`)),
    string: (value, path) =>
      typeof value === "string" && value.length > 0 ? value : fail(path, `must be a non-empty string, got ${show(value)}`),
    boolean: (value, path) => (typeof value === "boolean" ? value : fail(path, `must be true or false, got ${show(value)}`)),
    integer: (value, path, min, max) =>
      Number.isInteger(value) && (value as number) >= min && (value as number) <= max
        ? (value as number)
        : fail(path, `must be an integer from ${min} to ${max}, got ${show(value)}`),
    oneOf: <T extends string | number>(value: unknown, options: readonly T[], path: string): T => {
      const match = options.find((option) => option === value);
      return match ?? fail(path, `must be one of ${options.join(", ")}, got ${show(value)}`);
    },
  };
}
