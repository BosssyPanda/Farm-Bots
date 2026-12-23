/**
 * Every word of "Step by step" (running code line by line). The words that stand on the owner's picked picture
 * (picks/line-by-line.jpg, look 1: "Step by step", "Back", "Forward", "Play", "Step 6 of 17", "was 7", "reads 8") are APPROVED by
 * that pick; every other word is a DRAFT proposal, listed in the report. The sentences are made by lib/debug/sentence.ts.
 */
export const STEP_COPY = {
  /** PICTURE: the button, and the clipboard's title. */
  button: "Step by step",
  title: "Step by step",
  /** ORDER: what the button says for at most 2 s while the steps come. */
  gettingReady: "Getting ready...",
  /** PICTURE: the wooden strip. */
  back: "Back",
  forward: "Forward",
  play: "Play",
  /** DRAFT: Play turns into this while it runs. */
  pause: "Pause",
  /** DRAFT: the close button's name for screen readers (the picture shows only a cross). */
  close: "Close step by step",
  /** DRAFT: the strip's, the slider's and the code's names for screen readers. */
  strip: "Step by step controls",
  slider: "Step",
  codeOf: "Code of the run",
  /** DRAFT: the shelf under the code and the quiet row of the other values. */
  tags: "Values on this line",
  others: "Other values",
  /** PICTURE: the small line under a changed value, and the tag above Bossy. */
  was: (value: string): string => `was ${value}`,
  reads: (value: string): string => `reads ${value}`,
  /** PICTURE: "Step 6 of 17". */
  stepOf: (n: number, total: number): string => `Step ${n} of ${total}`,
  /** DRAFT: shown under the sentence when a limit cut the trace short. */
  cut: "The run was longer. Only its first steps are shown.",
  /** DRAFT: a tag's spoken form. */
  tagSpoken: (name: string, value: string, was: string | null): string => (was === null ? `${name} is ${value}` : `${name} is ${value}, was ${was}`),
} as const;
