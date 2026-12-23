/** The recap after 3 wrong runs: it comes with the 3rd run in a row that was not right in the same challenge and stays until the challenge is passed. */
export const RECAP_AFTER = 3;

export function recapShows(record: { readonly status: string; readonly notRightRuns?: number } | undefined): boolean {
  return record !== undefined && record.status !== "passed" && (record.notRightRuns ?? 0) >= RECAP_AFTER;
}
