/**
 * Every word the Foreman's kit shows, in one module. DRAFT: the founder approves a copy deck later.
 * Words marked SAMPLE are copied from the approved sample, look-samples commit 6362a5d (index.html and
 * shared/ui.js); words marked APPROVED name the founder answer that approved them; the rest are new DRAFT words.
 */
export const KIT_COPY = {
  // SAMPLE: top bar
  islandKicker: "Island 01",
  hintButton: "Hint",
  hintDialog: "Hint",
  hintObjectiveKicker: "Objective",
  hintKicker: "Hint",
  skyButton: "Sky",
  skyDialog: "Sky and weather",
  timeLabel: "Time of day",
  cycleLabel: "Day cycle",
  weatherLabel: "Weather",
  cycleOn: "On",
  cycleOff: "Off",
  muteLabel: "Mute sound",
  muteTitle: "Mute (M)",
  unmuteTitle: "Unmute (M)",
  // SAMPLE: code clipboard
  foldLabel: "Fold code card",
  tabLabel: "Code",
  statusReady: "Ready",
  // SAMPLE: run
  run: "Run",
  running: "Running",
  // SAMPLE: results
  resultsTitle: "Challenge passed",
  runAgain: "Run again",
  close: "Close",
  // SAMPLE: bottom left
  tour: "Tour",
  resetView: "Reset view",
  help: "Drag to look around · Scroll to zoom · Double-click to fly",
  // DRAFT: accessible names and the dash reading
  levelGroup: "Level and experience",
  experience: "Experience",
  /** DRAFT: the level sign's line at the top level (50), where no XP is needed. */
  topLevel: "Top level",
  notCounted: "not counted yet",
  coins: "Coins",
  crops: "Crops harvested",
  viewGroup: "View",
  codeLines: "Java source",
  // DRAFT: the not-passed note and the printout strip (brief-kit-notpassed.md)
  notYet: "Not yet",
  markedLine: "Problem on this line",
  printout: "Printout",
  rollUp: "Roll up",
  unroll: "Unroll",
  truncatedNote: "Only the first 16 KB is shown.",
  // APPROVED (founder answer line 147, "Approve all three (rec)"): the results board's heading, shown as
  // "VISIBLE TEST", and its two row labels
  boardTitle: "Visible test",
  boardReturned: "Returned",
  boardExpected: "Expected",
  /**
   * APPROVED (founder answer line 154, "\"Nothing returned\" (rec)"): the Returned value when the method returned
   * nothing (it threw, or ran out of time inside it).
   */
  boardNoValue: "Nothing returned",
  /** APPROVED as shown with the approved look (founder answer line 146): the board's pass stamp; its not-yet stamp is notYet. */
  boardPassed: "Passed",
} as const;

/** SAMPLE: the four time-of-day presets and two weather presets, in the sample's order. */
export const TIME_OPTIONS = [
  { value: "golden", label: "Golden hour" },
  { value: "day", label: "Day" },
  { value: "dusk", label: "Dusk" },
  { value: "night", label: "Night" },
] as const;

export const WEATHER_OPTIONS = [
  { value: "clear", label: "Clear" },
  { value: "rain", label: "Rain" },
] as const;

export type TimePreset = (typeof TIME_OPTIONS)[number]["value"];
export type WeatherPreset = (typeof WEATHER_OPTIONS)[number]["value"];

/** DRAFT: the dash a null value shows. */
export const DASH = "—";

/** DRAFT: the pass sheet's XP chip, "+{xp} XP" (what the pass paid). */
export function xpGain(xp: number): string {
  return `+${xp} XP`;
}

/** DRAFT: the goal sign's accessible name, "Goal: {goal line}"; Next challenge moves the focus to the sign. */
export function goalName(goal: string): string {
  return `Goal: ${goal}`;
}
