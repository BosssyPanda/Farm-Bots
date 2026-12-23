import type { ReactNode } from "react";
import { LiveRunKitProvider } from "@/lib/ui/run/LiveRunKitProvider";

/** /farm: the live run kit (the save in browser storage, runs through /api/run), as /map and /island/[id] have it. */
export default function FarmLayout({ children }: { children: ReactNode }) {
  return <LiveRunKitProvider>{children}</LiveRunKitProvider>;
}
