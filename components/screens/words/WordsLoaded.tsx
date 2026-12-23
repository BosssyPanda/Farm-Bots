"use client";
/** The Java words paper with the player's own save and the way to the lesson (loaded when the paper is first opened). */
import { useRouter } from "next/navigation";
import { useMemo, type ReactElement } from "react";
import { wordsFor, type JavaWord } from "@/lib/ui/javaWords";
import { useSaveProgress } from "@/lib/ui/saveHooks";
import { WordsPaper } from "./WordsPaper";

export default function WordsLoaded({ onClose, first }: { readonly onClose?: () => void; readonly first?: string }): ReactElement {
  const router = useRouter();
  const progress = useSaveProgress();
  const save = progress?.save ?? null;
  const { known, waiting } = useMemo(() => (save === null ? { known: [], waiting: 0 } : wordsFor(save)), [save]);
  const open = (word: JavaWord): void => {
    onClose?.();
    router.push(`/island/${word.island}?step=${encodeURIComponent(`${word.topic}/watch`)}`);
  };
  return <WordsPaper known={known} waiting={waiting} onOpenLesson={open} onClose={onClose} first={first} />;
}
