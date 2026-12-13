import { CHALLENGE_PARAM } from "./challenge";

/** A page's ?challenge= value: the one given, or null when there is none or it was given more than once. */
export function challengeParamOf(query: Readonly<Record<string, string | string[] | undefined>> | undefined): string | null {
  const value = query?.[CHALLENGE_PARAM];
  return typeof value === "string" ? value : null;
}
