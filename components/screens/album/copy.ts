/** DRAFT copy for the album (brief-common rule 8): not founder-approved yet. The proposals of the owner's picture are used as they are. */
export const ALBUM_COPY = {
  pageTitle: "Collections · Aetherscript",
  title: "Collections",
  map: "Map",
  found: "Found",
  notFound: "Not found yet",
  growing: "Setting up the shelves…",
  tabs: "Pages of the album",
  gift: (name: string): string => `A full shelf gives a gift: the ${name}`,
  putOnFarm: "Put it on your farm",
  giftReady: (name: string): string => `The ${name} is yours`,
  total: (found: number, all: number): string => `${found} of ${all} found`,
  foundOn: (day: string): string => `Found ${day}`,
} as const;

/** "6 Dec" for the day of a badge. */
export function dayWords(at: number): string {
  return new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}
