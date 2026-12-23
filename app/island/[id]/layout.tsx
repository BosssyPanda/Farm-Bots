import type { ReactNode } from "react";
import { BootGate } from "@/components/world/stage/BootGate";
import { IslandBoot } from "@/components/world/stage/IslandBoot";
import { ISLAND_IDS, type IslandId } from "@/components/world/islands/registry";

/** /island/[id]: the island's first moment is in the page's own HTML (IslandBoot), before any script. */
export default async function IslandPageLayout({ children, params }: { readonly children: ReactNode; readonly params: Promise<{ readonly id: string }> }) {
  const { id } = await params;
  const known = (ISLAND_IDS as ReadonlyArray<string>).includes(id);
  return (
    <>
      {known ? (
        <BootGate>
          <IslandBoot islandId={id as IslandId} />
        </BootGate>
      ) : null}
      {children}
    </>
  );
}
