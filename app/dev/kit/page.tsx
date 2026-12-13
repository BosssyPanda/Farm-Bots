/**
 * /dev/kit: the Foreman's kit game screen over a flat golden-hour colour, to compare with the approved
 * pictures. `?state=ready|running|passed|hint|sky|night|reduced`. 404 in production (app/dev/layout.tsx).
 */
import type { Metadata } from "next";
import type { ReactElement } from "react";
import { cx } from "@/lib/ui/cx";
import { fontVariables } from "@/lib/ui/fonts";
import { kitFontVariable } from "@/lib/ui/kitFont";
import { KitDemo } from "./KitDemo";
import { parseKitState } from "./states";

export const metadata: Metadata = {
  title: "Foreman's kit (dev)",
  robots: { index: false, follow: false },
};

interface KitPageProps {
  readonly searchParams: Promise<{ readonly state?: string | string[] }>;
}

export default async function DevKitPage({ searchParams }: KitPageProps): Promise<ReactElement> {
  const { state } = await searchParams;
  return (
    <main className={cx(fontVariables, kitFontVariable)}>
      <KitDemo state={parseKitState(Array.isArray(state) ? state[0] : state)} />
    </main>
  );
}
