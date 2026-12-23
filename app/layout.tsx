import type { Metadata } from "next";
import type { ReactNode } from "react";
// Fonts before globals.css, as in v1, so the font and v1 stylesheets keep their order.
import { fontVariables } from "@/lib/ui/fonts";
import AppMotionConfig from "@/components/AppMotionConfig";
import { WorldHost } from "@/components/screens/WorldHost";
import GameMusic from "@/components/ui/GameMusic";
import { OpenHere } from "@/components/screens/OpenHere";
import { alwaysOpenIslandIds, openIslandIds } from "@/lib/ui/openIslands";
import { prefsPrepaintScript } from "@/lib/ui/prefsStorage";
import "./globals.css";

/**
 * Applies the saved text size and motion to <html> before the first paint, on the new screens
 * only (lib/ui/prefsStorage.ts). Built on the server from constants alone: no player or request
 * data reaches it, which is what makes the inline HTML safe.
 */
const PREFS_PREPAINT = { __html: prefsPrepaintScript() };

export const metadata: Metadata = {
  title: "Aetherscript",
  description: "Learn Java by writing real code to automate a farming drone.",
  icons: {
    icon: "/favicon.svg",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The pre-paint script may set <html>'s font-size and data-motion before React hydrates it.
    <html lang="en" className={fontVariables} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={PREFS_PREPAINT} />
        <OpenHere ids={alwaysOpenIslandIds()} />
        <AppMotionConfig>
          <WorldHost openIslands={openIslandIds()}>{children}</WorldHost>
        </AppMotionConfig>
        <GameMusic />
      </body>
    </html>
  );
}
