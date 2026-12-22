"use client";
/**
 * The answers of the island on screen (lib/ui/islandAnswers.ts reads them on the server, the island page hands them to the kit).
 * `useAnswer` gives a challenge's answer files, or null when the page handed over none (the dev pages).
 */
import { createContext, useContext, type ReactElement, type ReactNode } from "react";
import type { ChallengeAnswer } from "./islandAnswers";

type Answers = Readonly<Record<string, ChallengeAnswer>>;

const NONE: Answers = {};
const AnswersContext = createContext<Answers>(NONE);

export function AnswersProvider({ answers, children }: { readonly answers: Answers; readonly children: ReactNode }): ReactElement {
  return <AnswersContext.Provider value={answers}>{children}</AnswersContext.Provider>;
}

export function useAnswer(challengeId: string): ChallengeAnswer | null {
  return useContext(AnswersContext)[challengeId] ?? null;
}
