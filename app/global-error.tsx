"use client";

// The error screen of the root layout. The 3D world lives in the layout (WorldHost), above app/error.tsx, so a world that
// fails to load or to draw lands here: the same board, the same words, the same 2 ways on. Without this file the player
// gets the framework's bare white page.
import ErrorBoundary from "./error";
import { fontVariables } from "@/lib/ui/fonts";
import "./globals.css";

export default function GlobalError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en" className={fontVariables}>
      <body>
        <ErrorBoundary {...props} />
      </body>
    </html>
  );
}
