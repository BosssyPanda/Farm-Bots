import type { ReactNode } from "react";
import { LiveRunKitProvider } from "@/lib/ui/run/LiveRunKitProvider";

/** /album reads the save (and records a gift in it), so it gets the live run kit like /map and /skills. */
export default function AlbumLayout({ children }: { children: ReactNode }) {
  return <LiveRunKitProvider>{children}</LiveRunKitProvider>;
}
