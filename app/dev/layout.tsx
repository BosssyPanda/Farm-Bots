import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { FixtureRunKitProvider } from "@/lib/ui/run/FixtureRunKitProvider";

/**
 * Developer pages (/dev/ui, /dev/bench, /dev/asset-viewer, /dev/playback) ship in
 * every build but answer 404 in production (docs/lanes.md). Previews keep them.
 * Their screens run on the FIXTURE kit (FIXTURE outcomes, a memory save), never the
 * player routes' live kit (brief-ui-w5-kitprep Update 5).
 */
export default function DevLayout({ children }: { children: ReactNode }) {
  if (process.env.VERCEL_ENV === "production") notFound();
  return <FixtureRunKitProvider>{children}</FixtureRunKitProvider>;
}
