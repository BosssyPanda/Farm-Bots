/**
 * The island kit page (brief-ui-w5-kitprep item 4; Update 5): the AppShell's world with no top bar, and the
 * Foreman's kit over it. The kit draws its own HUD, so it reports what it covers of the world itself
 * (worldInsets "screen"). The page hands the kit the island's challenges in island order: on /island/[id] all
 * of them, read here on the server (lib/ui/kitChallenges.ts); on /dev/island/[id] the ones the FIXTURE kit can
 * answer (lib/ui/kit/fixtureChallenges.ts). The kit opens the one ?challenge= names, else the first not yet
 * passed (useOpenChallenge). kitKind is the kit the route's provider hands out: "live" or "fixture". A server
 * component; the kit is a client child, given only plain data.
 */
import type { ReactElement } from "react";
import { AppShell } from "@/components/screens/AppShell";
import type { IslandEntry } from "@/components/world/islands/registry";
import type { ShellArrangement } from "@/lib/design/theme.mjs";
import type { BoardVariant } from "@/lib/ui/kit/board";
import type { KitChallenge } from "@/lib/ui/kit/challenge";
import { fixtureChallenges } from "@/lib/ui/kit/fixtureChallenges";
import { kitChallenges } from "@/lib/ui/kitChallenges";
import { kitFontVariable } from "@/lib/ui/kitFont";
import type { RunKitKind } from "@/lib/ui/run/runKit";
import { KitIslandScreen } from "./KitIslandScreen";

export interface KitIslandPageProps {
  readonly island: IslandEntry;
  /** The kit the route's provider hands out. */
  readonly kitKind: RunKitKind;
  /** The page's ?challenge= value, or null when there is none. */
  readonly challengeParam?: string | null;
  /** The results board look the page's ?board= turns on (lib/ui/kit/board.ts); null or omitted: none. */
  readonly boardVariant?: BoardVariant | null;
  /** Dev pages only; the kit has no panels, so it changes nothing on screen. */
  readonly arrangement?: ShellArrangement;
}

/** The live kit runs every challenge; the FIXTURE kit answers only the ones its fixture catalog holds. */
function challengesFor(island: IslandEntry, kitKind: RunKitKind): readonly KitChallenge[] {
  return kitKind === "live" ? kitChallenges(island.id) : fixtureChallenges(island.id);
}

export function KitIslandPage({ island, kitKind, challengeParam = null, boardVariant = null, arrangement }: KitIslandPageProps): ReactElement {
  const challenges = challengesFor(island, kitKind);
  if (challenges.length === 0) throw new Error(`island "${island.id}" has no challenges for the kit to hold`);
  return (
    <AppShell world topBar={false} worldInsets="screen" arrangement={arrangement}>
      <div className={kitFontVariable}>
        <KitIslandScreen
          island={{ id: island.id, name: island.name, order: island.order }}
          challenges={challenges}
          challengeParam={challengeParam}
          kitKind={kitKind}
          boardVariant={boardVariant}
        />
      </div>
    </AppShell>
  );
}
