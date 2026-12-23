import type { ReactNode } from "react";
import { LiveRunKitProvider } from "@/lib/ui/run/LiveRunKitProvider";

/** /skills reads the save, so it gets the live run kit like /map and /island/[id]. */
export default function SkillsLayout({ children }: { children: ReactNode }) {
  return <LiveRunKitProvider>{children}</LiveRunKitProvider>;
}
