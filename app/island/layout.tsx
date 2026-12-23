import type { ReactNode } from "react";
import { CrateMoment } from "@/components/screens/crate/CrateMoment";
import { LiveRunKitProvider } from "@/lib/ui/run/LiveRunKitProvider";

/**
 * /island/[id]: the live run kit (brief-ui-w5-kitprep Update 5 item 1), so its screens read the save in browser
 * storage and run code through /api/run. The provider sits on the player routes that read the kit (/map and
 * /island/[id]) rather than the root layout, so /title and /settings stay within their bundle budget without the
 * kit's code; the dev pages get the FIXTURE kit from app/dev/layout.tsx.
 */
export default function IslandLayout({ children }: { children: ReactNode }) {
  return (
    <LiveRunKitProvider>
      {children}
      <CrateMoment />
    </LiveRunKitProvider>
  );
}
