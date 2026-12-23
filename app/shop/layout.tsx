import type { ReactNode } from "react";
import { LiveRunKitProvider } from "@/lib/ui/run/LiveRunKitProvider";

/** /shop reads and writes the save in browser storage: the live kit, as /map and /island do. */
export default function ShopLayout({ children }: { children: ReactNode }) {
  return <LiveRunKitProvider>{children}</LiveRunKitProvider>;
}
