"use client";
/**
 * The farm page's shell: the AppShell's world with the kit's insets, then either the farm (open from the first pass of First Sprout)
 * or, for a farm opened by hand before that, one line that says what opens it. The 3D farm code and the editor load only when the
 * farm is open.
 */
import dynamic from "next/dynamic";
import Link from "next/link";
import type { ReactElement } from "react";
import { AppShell } from "@/components/screens/AppShell";
import { farmIsOpen } from "@/lib/game/farmGate";
import { FARM_WORDS } from "@/lib/client/farmWords";
import { kitFontVariable } from "@/lib/ui/kitFont";
import { useSaveSnapshot } from "@/lib/ui/saveHooks";
import s from "./farm.module.css";

const FarmScreen = dynamic(() => import("./FarmScreen").then((module) => module.FarmScreen), { ssr: false });

export function FarmPage(): ReactElement {
  const snapshot = useSaveSnapshot();
  const save = snapshot?.save ?? null;
  const open = save !== null && farmIsOpen(save);
  return (
    <AppShell world topBar={false} worldInsets="screen">
      <div className={kitFontVariable}>
        {open ? (
          <FarmScreen />
        ) : save === null ? null : (
          <main className={s.closed} data-farm-closed>
            <p>{FARM_WORDS.closedLine}</p>
            <Link href="/map">{FARM_WORDS.closedLink}</Link>
          </main>
        )}
      </div>
    </AppShell>
  );
}
