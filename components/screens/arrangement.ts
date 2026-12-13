/**
 * The dev pages' ?arrangement= override (brief-ui-w3b step 2): docked or floating panels for one
 * page view; every other page uses tokens.json layout.shell.arrangement. Anything else is refused
 * with an explicit error rather than quietly ignored.
 */
import { SHELL_ARRANGEMENTS, type ShellArrangement } from "@/lib/design/theme.mjs";

export function arrangementParam(value: string | readonly string[] | undefined): ShellArrangement | undefined {
  if (value === undefined) return undefined;
  const arrangement = typeof value === "string" ? SHELL_ARRANGEMENTS.find((known) => known === value) : undefined;
  if (arrangement === undefined) {
    throw new RangeError(`?arrangement= must be one of ${SHELL_ARRANGEMENTS.join(", ")}, got ${JSON.stringify(value)}`);
  }
  return arrangement;
}
