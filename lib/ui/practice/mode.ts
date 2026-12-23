/** What the lesson step screen needs to run as a practice question (components/screens/practice/PracticeScreen.tsx hands it over). */
export interface PracticeMode {
  /** The ticket: "Practice 1 of 3". */
  readonly label: string;
  /** The place of this question among the cards, 0-based, and how many there are (the pegs). */
  readonly index: number;
  readonly total: number;
  readonly last: boolean;
  /** The closing line after the last question is up. */
  readonly closing: boolean;
  /** The question was answered right: records it and pays the card; returns the XP paid. `rightFirstTry`: no wrong answer before. */
  onAnswered(rightFirstTry: boolean): number;
  /** The first wrong try of this question: written to the save at once (a gold question waits for tomorrow, a schedule card comes back later). */
  onWrong(): void;
  /** To the next question, or to the closing line after the last. */
  onNext(): void;
  /** The closing line's plank: the practice is over, the player goes back to where they came from. */
  onEnd(): void;
}
