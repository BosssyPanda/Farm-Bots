/** /words (order java-words): the Java words as a page, with Home Farm beside it as Settings has it. */
import type { Metadata } from "next";
import type { ReactElement } from "react";
import { PlainShell } from "@/components/screens/plain/PlainShell";
import { WordsPage } from "@/components/screens/words/WordsPage";

export const metadata: Metadata = { title: "Java words" };

export default function WordsRoute(): ReactElement {
  return (
    <PlainShell live={{ island: null }}>
      <WordsPage />
    </PlainShell>
  );
}
