/**
 * The words of practice. Approved by the owner (23 December, on the pictures): "Quick practice", "3 questions from lessons you found
 * hard. About 2 minutes.", "Start", "Later", "Practice", "Practice 1 of 3". Every other word here is a proposal, marked, until the owner has seen it.
 */
export const PRACTICE_COPY = {
  title: "Quick practice",
  start: "Start",
  later: "Later",
  sign: "Practice",
  /** The ticket: "Practice 1 of 3". */
  ticket: (n: number, total: number): string => `Practice ${n} of ${total}`,
  /** PROPOSAL: the ticket of the 2 questions for gold (the owner's words: "For gold 1 of 2"). */
  goldTicket: (n: number, total: number): string => `For gold ${n} of ${total}`,
  /** PROPOSAL: after the 2 questions, 1 kind line when the topic is not mastered yet. */
  goldPartly: (right: number, total: number): string => (right === 0 ? `0 of ${total} right. Try both again tomorrow.` : `${right} of ${total} right. Try the other one again tomorrow.`),
  /** The big stamp's word (the owner: "gold stamp Mastered"). */
  goldStamp: "Mastered",
  /** The plank after the stamp (the coordinator's word). */
  goldNext: "Next",
  /** The card's text: the number is the real number of questions due. 2 and 3 are approved; 1 is a proposal. */
  offer: (count: number): string => (count === 1 ? "1 question from a lesson you found hard. About 1 minute." : `${count} questions from lessons you found hard. About 2 minutes.`),
  /** PROPOSAL: the sign's words for a screen reader. */
  signLabel: (count: number): string => `Practice, ${count} ${count === 1 ? "question" : "questions"} waiting`,
  /** PROPOSAL: the plank after a right answer. */
  next: "Next question",
  /** PROPOSAL: the plank after the last right answer, and the one closing line. */
  done: "Done",
  closing: "That is all for now. Well done.",
  back: "Back",
} as const;
