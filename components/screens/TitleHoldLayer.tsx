"use client";
/**
 * Shows the title's held last picture over the world (lib/stores/titleHold.ts) and fades it out in 0.3 s once it is released.
 * It sits above the stage and below the signs; it takes no pointer. Leaving the map and island pages releases it too.
 */
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactElement } from "react";
import { useTitleHold } from "@/lib/stores/titleHold";
import { isHostedPath } from "./WorldHost";

const FADE_MS = 300;

export function TitleHoldLayer(): ReactElement | null {
  const image = useTitleHold((state) => state.image);
  const path = usePathname();
  const host = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState<HTMLCanvasElement | null>(null);
  // A new held picture is taken into state while rendering (the documented way to adjust state to a changed value).
  if (image !== null && image !== shown) setShown(image);
  const fading = image === null && shown !== null;
  useEffect(() => {
    if (!fading) return undefined;
    const done = window.setTimeout(() => setShown(null), FADE_MS + 50);
    return () => window.clearTimeout(done);
  }, [fading]);
  useEffect(() => {
    if (!isHostedPath(path) && path !== "/title" && !path.startsWith("/basics")) useTitleHold.getState().release();
  }, [path]);
  useEffect(() => {
    const node = host.current;
    if (node === null || shown === null) return undefined;
    node.replaceChildren(shown);
    return () => node.replaceChildren();
  }, [shown]);
  if (shown === null) return null;
  return <div ref={host} aria-hidden="true" data-title-hold style={{ position: "fixed", inset: 0, zIndex: "var(--fb-z-world)", pointerEvents: "none", opacity: fading ? 0 : 1, transition: `opacity ${FADE_MS}ms linear` }} />;
}
