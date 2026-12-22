/**
 * The clipboard's file tabs (founder pick: one tab per file, with its file name). Pure rules shared by the challenge screen and the
 * lesson screen: which tab opens first, which tab a compile error opens, what the tab list holds and which of the two looks a
 * development page draws (?tabs=1 paper index tabs, ?tabs=2 small wooden tabs; 1 is the default; production never reads it).
 */
import type { PlayerFile } from "@/fixtures/engine/first-pass/types";

/** One tab: a file's name and whether the player may change it. */
export interface FileTab {
  readonly name: string;
  readonly readOnly: boolean;
}

/** The two looks the founder picks from (design pictures only). */
export type TabsSkin = 1 | 2;

export const DEFAULT_TABS_SKIN: TabsSkin = 1;

/** The query parameter that picks the look on a development page. */
export const TABS_PARAM = "tabs";

/** The tab list of a file list, in file order. */
export function tabsOf(files: readonly { readonly name: string; readonly readOnly?: boolean }[]): readonly FileTab[] {
  return files.map((file) => ({ name: file.name, readOnly: file.readOnly === true }));
}

/** The file that opens first: the first one the player may change. Throws when there is none, as a challenge with nothing to edit is a content bug. */
export function firstEditable(files: readonly PlayerFile[], owner: string): PlayerFile {
  const file = files.find((candidate) => candidate.readOnly !== true);
  if (file === undefined) throw new Error(`"${owner}" has no file the player can edit`);
  return file;
}

/** The tab to show: the chosen one while it is one of the files, else `fallback`. */
export function shownTab(files: readonly { readonly name: string }[], chosen: string | null, fallback: string): string {
  return chosen !== null && files.some((file) => file.name === chosen) ? chosen : fallback;
}

/** The file a settled run's error points at when it is one of the tabs, else null (the tab then stays). */
export function errorTab(files: readonly { readonly name: string }[], markedFile: string | null, diagnosticFiles: readonly (string | null)[]): string | null {
  const names = new Set(files.map((file) => file.name));
  if (markedFile !== null && names.has(markedFile)) return markedFile;
  for (const file of diagnosticFiles) if (file !== null && names.has(file)) return file;
  return null;
}

/** `?tabs=` as a development page reads it: "2" is the wooden tabs, anything else the default. */
export function skinFromSearch(search: string, development: boolean): TabsSkin {
  if (!development) return DEFAULT_TABS_SKIN;
  return new URLSearchParams(search).get(TABS_PARAM) === "2" ? 2 : DEFAULT_TABS_SKIN;
}
