"use client";
import { lazy, Suspense, type ReactElement } from "react";

const WordsLoaded = lazy(() => import("./WordsLoaded"));

/** The paper on the page, on the right of the window; the island lives beside it. */
export function WordsPage(): ReactElement {
  return (
    <div style={{ position: "relative", marginLeft: "auto", width: "min(820px, 100%)", height: "calc(100vh - 150px)", minHeight: 420 }}>
      <Suspense fallback={null}>
        <WordsLoaded />
      </Suspense>
    </div>
  );
}
