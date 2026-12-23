"use client";
import { lazy, Suspense, type ReactElement } from "react";

const WordsLoaded = lazy(() => import("./WordsLoaded"));

/**
 * The paper on the page, on the right of the window; the island lives beside it. Its place comes from padding, never from a margin: a
 * margin at the top of the page would push the hanging signs down with it.
 */
export function WordsPage(): ReactElement {
  return (
    <div style={{ display: "flex", justifyContent: "flex-end", boxSizing: "border-box", minHeight: "100dvh", padding: "90px 44px 30px 24px" }}>
      <div style={{ position: "relative", width: "min(820px, 66vw)", height: "calc(100dvh - 130px)", minHeight: 420 }}>
        <Suspense fallback={null}>
          <WordsLoaded />
        </Suspense>
      </div>
    </div>
  );
}
