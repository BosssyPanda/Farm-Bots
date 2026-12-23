/**
 * Every word the Foreman's kit shows, in one module. DRAFT: the founder approves a copy deck later.
 * Words marked SAMPLE are copied from the approved sample, look-samples commit 6362a5d (index.html and
 * shared/ui.js); words marked APPROVED name the founder answer that approved them; the rest are new DRAFT words.
 */
/** SAMPLE: the island sign's small line, "Island 01" in the sample; the number is the island's own order (island.json), two digits. */
export function islandKicker(order: number): string {
  return `Island ${String(order).padStart(2, "0")}`;
}

/** The row of code signs under the code (lib/ui/signs.ts): its name and what a screen reader says for each key. */
export const SIGNS_COPY = {
  label: "Signs",
  /** The small word beside a key that stands for a word. */
  small: { or: "or", and: "and", not: "not" } as Readonly<Record<string, string>>,
  names: {
    "paren-open": "opening round bracket",
    "paren-close": "closing round bracket",
    "brace-open": "opening curly bracket",
    "brace-close": "closing curly bracket",
    "bracket-open": "opening square bracket",
    "bracket-close": "closing square bracket",
    less: "less than",
    greater: "greater than",
    equals: "equals",
    or: "or",
    and: "and",
    not: "not",
    plus: "plus",
    minus: "minus",
    times: "times",
    divide: "divided by",
    remainder: "remainder",
    quote: "double quote",
    apostrophe: "single quote",
    semicolon: "semicolon",
    backslash: "backslash",
    colon: "colon",
    underscore: "underscore",
    comma: "comma",
    star: "star, all columns",
  } as Readonly<Record<string, string>>,
} as const;

export const KIT_COPY = {
  // SAMPLE: top bar
  hintButton: "Hint",
  hintDialog: "Hint",
  hintObjectiveKicker: "Objective",
  /** APPROVED (founder, 2026-12-22, "Use them all (rec)"): the mini button that opens the next hint. */
  nextHint: "Next hint",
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
  /** The recap after 3 wrong runs: the title is the founder's tick wording ("a short reminder of the lesson"), the button the approved "Full lesson" tab name. */
  recapTitle: "A quick look back",
  fullLesson: "Full lesson",
  /** The owner's words (23 Dec 2026, "Pass + 2 questions"): the small button and the quiet line after a wrong answer. */
  goForGold: "Go for gold",
  tryTomorrow: "Try again tomorrow.",
  /** APPROVED (founder, 23 Dec 2026, "On the paper", picks/results.jpg look 1): the words of the results paper's extras. */
  newBest: "New best",
  oldBest: (steps: number): string => `Old best was ${steps}.`,
  rightInRow: (n: number): string => `${n} right in a row`,
  fewerThan: (steps: number): string => `Fewer than ${steps}? Run again anytime.`,
  barLevel: (xp: number, level: number): string => `${xp} XP to level ${level}`,
  barIsland: (more: number, island: string): string => `${more} more to open ${island}`,
  /** PROPOSAL (not founder-approved yet): the gold stamp. */
  masteredStamp: (topic: string): string => `Mastered: ${topic}`,
  close: "Close",
  // SAMPLE: bottom left
  tour: "Tour",
  resetView: "Reset view",
  javaWords: "Java words",
  help: "Drag to look around · Scroll to zoom · Double-click to fly",
  // DRAFT: accessible names and the dash reading
  levelGroup: "Level and experience",
  experience: "Experience",
  /** DRAFT: the level sign's line at the top level (50), where no XP is needed. */
  topLevel: "Top level",
  notCounted: "not counted yet",
  coins: "Coins",
  crops: "Crops harvested",
  /** The crop sign, look A (founder pick 23 Dec): the caption under the number and the sign's spoken name. */
  thisRun: "This run",
  allTime: "All time",
  cropsThisRun: "Crops harvested this run",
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
  // Lesson steps. APPROVED (founder answer line 155, Option A): the six words below. Everything else here is DRAFT.
  right: "Right",
  notGraded: "Not graded",
  gotIt: "Got it",
  nextStep: "Next step",
  challenge: "Challenge",
  lesson: "Lesson",
  /** APPROVED (founder, 2026-12-22, picks of the "Bossy explains" card): the small button on the card, during a challenge, that opens the whole lesson. */
  allSteps: "All steps",
  /** PROPOSAL (not founder-approved yet): the test-out button on a lesson's first card and the line under it. */
  knowIt: "I know this already",
  knowItNote: "Pass the challenge and this lesson is done.",
  /** DRAFT: the plank's word while a Predict pick or Fill blanks wait to be checked. */
  check: "Check",
  /** DRAFT: the small button beside the walk's pegs that goes to the step before. */
  back: "Back",
  /** APPROVED (founder answer line 181, as written): what to do on a Watch step before Run. */
  watchHow: "Press Run to watch Bossy follow the code.",
  /** APPROVED (founder answer line 181, as written): what to do on a Predict step. */
  predictHow: "Click the answer you think is right, then press Check.",
  /** APPROVED (founder answer line 181, as written): what to do on a Fill step. */
  fillHow: "Click a blank and type the missing word, then press Check.",
  fillFirst: "Fill every blank to check them.",
  /** DRAFT: the head note over the code. */
  readOnly: "Read only",
  /** DRAFT (not approved): the tab list's name for a screen reader; never drawn. */
  filesLabel: "Files",
  /** APPROVED (founder, 2026-12-22, "Use them all (rec)"): the Watch line once the last line has run. */
  allLinesRan: "All the lines have run.",
  /** APPROVED (same answer): a Fill blank that differs from an accepted form only in capitals. */
  capitalsOnly: "Java is exact about capital letters.",
  /** APPROVED (same answer): a Fill blank with brackets, a dot or a semicolon typed around an accepted name. */
  wrapped: "The brackets are already in the code. Type only the name.",
  /** APPROVED (founder, 2026-12-22, "Use them all (rec)"): what to do on a Tweak step before Run. */
  tweakHow: "Change the highlighted part, then press Run.",
  /** APPROVED (same answer): what to do on a Fix step before Run. */
  fixHow: "Find the bug, fix the code, then press Run.",
  /** APPROVED (same answer): what to do on a Write step before Run. */
  writeHow: "Write your code on the yellow lines, then press Run.",
  /** APPROVED (same answer): before a Fix step's symptom sentence. */
  whatHappensNow: "What happens now:",
  /** APPROVED (same answer): the refused edit on a Tweak step. */
  oneToken: "Change only 1 word, number or sign.",
  /** APPROVED (same answer): the mini button that puts the shown answer into the player's part. */
  showMe: "Show me",
  /** APPROVED (founder sprint 2026-12-22, words-for-approval.json "showMeOpen"): beside the Show me button when it opens, announced to screen readers. */
  showMeOpen: "The Show me button is open now: it writes the answer into your code and finishes the step.",
  /** NEW (founder order 2026-12-22, challenge Show me): the same row in a challenge, where Run still has to pass it. */
  showMeOpenChallenge: "The Show me button is open now: it writes the answer into your code. Then press Run.",
  /** APPROVED (same file, "firstTyped"): under the code, the first time the player has to type a whole line. The last 2 sentences explain the note above it, the first `//` a player meets (PENDING THE FOUNDER'S YES, 2026-12-23). */
  firstTyped: "Java reads every letter and sign. Capital letters count: Crop is not crop. The ; at the end tells Java that the line is finished. A line that starts with // is a note. Java skips it.",
  /** APPROVED (same file, "tilePair"): under the question of a step that names a pair such as (3, 0), until one such step is finished. */
  tilePair: "(3, 0) means 3 tiles across, then 0 tiles down. Counting starts at 0, on the top-left tile.",
  /** DRAFT: the Predict choices' group name. */
  choicesGroup: "Choices",
  /** DRAFT: the walk's accessible name. */
  walkGroup: "Lesson steps",
  /** APPROVED (founder pick 2026-12-22, "Under the island sign", design.md change 5; words as the founder wrote them): the two wooden tags under the island sign. */
  menu: "Menu",
  map: "Map",
  /** APPROVED (same pick, "The open Menu"): the small wooden panel's three lines. */
  menuSettings: "Settings",
  menuTitle: "Title screen",
  menuBack: "Back to the game",
} as const;

/** APPROVED (founder, 2026-12-22): the Right line on a server-run step, "All 3 tests match." (3 = the reply's case total). */
export function allTestsMatch(total: number): string {
  return `All ${total} tests match.`;
}

/** APPROVED (founder, 2026-12-22): the refused edit on a Write step, "Use at most 3 lines." (3 = the step's own limit). */
export function atMostLines(limit: number): string {
  return `Use at most ${limit} ${limit === 1 ? "line" : "lines"}.`;
}

/** APPROVED (founder, 2026-12-22): the head note on a Write step, "Line 5 is yours" or "Lines 3 to 5 are yours". */
export function linesAreYours(first: number, last: number): string {
  return first === last ? `Line ${first} is yours` : `Lines ${first} to ${last} are yours`;
}

/** APPROVED (founder, 2026-12-22): a hint's heading on the hint note, "Hint 1 of 3". */
export function hintHeading(n: number, total: number): string {
  return `Hint ${n} of ${total}`;
}

/** APPROVED (founder, 2026-12-22, "IB words + small tag (rec)"): the tag on the lesson sign, "IB B2.4.1 · SL" (or HL). */
export function ibTag(code: string, hl: boolean): string {
  return `IB ${code} · ${hl ? "HL" : "SL"}`;
}

/** APPROVED (founder, 2026-12-22): the tag above the plank once a step is solved, "Next: Step 3 of 5" or "Next: Challenge First Sprout". */
export function nextTag(what: string): string {
  return `Next: ${what}`;
}

/** DRAFT: "Step {n} of {total}" over the walk's pegs. */
export function stepOfTotal(n: number, total: number): string {
  return `Step ${n} of ${total}`;
}

/** DRAFT: the Fill head note. */
export function blanksNote(count: number): string {
  return `${count} ${count === 1 ? "blank" : "blanks"}`;
}

/** DRAFT: a Fill input's accessible name. */
export function blankName(n: number, of: number): string {
  return `Blank ${n} of ${of}`;
}

/** DRAFT: the Fill line for a wrong blank, "{typed} in blank {n}: {reason}". */
export function blankLine(n: number, typed: string, reason: string): string {
  return typed === "" ? `Blank ${n}: ${reason}` : `${typed} in blank ${n}: ${reason}`;
}

/** DRAFT: the Fill line when every blank fits. */
export const FILL_RIGHT_LINE = "Every blank fits.";

/** DRAFT: the Predict line for the right pick, "{choice} is right." */
export function predictRightLine(choice: string): string {
  return `${choice} is right.`;
}

/** DRAFT: the Watch line while a line runs, "Line {n} is running." */
export function lineRunning(n: number): string {
  return `Line ${n} is running.`;
}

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

/** DRAFT: a Predict choice's accessible name, with its mark when it has one. */
export function choiceName(text: string, mark: string | null): string {
  return mark === null ? text : `${text}, ${mark}`;
}
