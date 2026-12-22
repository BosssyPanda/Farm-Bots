/**
 * /basics: the beginner tutorial (14 short steps on data types and data structures, 1 small try each). The
 * AppShell frames it with no top bar and no world stage of its own: the screen draws the tutorial's 3D stage
 * (a separate download) and the papers over it. The words render on the server, so they can be read before the
 * 3D is there. The player's place in the tutorial is read in the browser (lib/ui/basics/progress.ts).
 */
import type { Metadata } from "next";
import type { ReactElement } from "react";
import { AppShell } from "@/components/screens/AppShell";
import { BasicsScreen } from "@/components/screens/basics/BasicsScreen";
import { BASICS_SCREEN_COPY } from "@/lib/ui/basics/words";

export const metadata: Metadata = { title: BASICS_SCREEN_COPY.pageTitle };

export default function BasicsPage(): ReactElement {
  return (
    <AppShell world topBar={false} worldInsets="screen">
      <BasicsScreen />
    </AppShell>
  );
}
