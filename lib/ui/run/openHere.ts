/**
 * The islands this copy of the game keeps open whatever the progress (every copy that is not the public site).
 * The server works them out (lib/ui/openIslands.ts alwaysOpenIslandIds) and the root layout hands them down
 * (components/screens/OpenHere.tsx); the live kit reads them when it makes the save store, which happens in the
 * browser after the first render, on whichever page the player lands.
 */
let ids: ReadonlyArray<string> = [];

export function setOpenHere(next: ReadonlyArray<string>): void {
  ids = next;
}

export function getOpenHere(): ReadonlyArray<string> {
  return ids;
}
