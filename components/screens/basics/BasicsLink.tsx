"use client";
/**
 * The Basics button on the title and the map: the tutorial again from step 1. The press clears the tries (how the
 * tutorial ended before, finished or skipped, stays), then the link opens /basics?step=1.
 */
import Link from "next/link";
import type { ReactElement } from "react";
import plain from "@/components/screens/plain/plain.module.css";
import type { PressableLinkProps } from "@/components/ui/PressableLink";
import { kitFontVariable } from "@/lib/ui/kitFont";
import { BASICS_LABEL } from "@/lib/ui/basics/size";
import { RESTART_HREF, readBasicsState, restarted, writeBasicsState } from "@/lib/ui/basics/progress";

/** The press on a Basics button: the tries start again (how the tutorial ended before stays). */
export function restartBasics(): void {
  writeBasicsState(restarted(readBasicsState()));
}

/** A small wooden sign on 2 ropes, like Map and Settings (the sky behind the map is light, so bare text was lost). The props stay for callers; the look is the sign's. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function BasicsLink(_props: Pick<PressableLinkProps, "variant" | "size">): ReactElement {
  return (
    <Link href={RESTART_HREF} className={`${kitFontVariable} ${plain.sign}`} style={{ marginTop: 0 }} onClick={restartBasics}>
      {BASICS_LABEL}
    </Link>
  );
}
