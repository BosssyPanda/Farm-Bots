import type { ReactNode } from "react";
import { LiveRunKitProvider } from "@/lib/ui/run/LiveRunKitProvider";

/** /words reads the player's save (which words they know), so it sits on the live run kit as /map and /island/[id] do. */
export default function WordsLayout({ children }: { children: ReactNode }) {
  return <LiveRunKitProvider>{children}</LiveRunKitProvider>;
}
