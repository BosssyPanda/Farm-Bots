/**
 * The island kit page (brief-ui-w5-kitprep item 4; Update 5): the AppShell's world with no top bar, and the
 * Foreman's kit over it. The kit draws its own HUD, so it reports what it covers of the world itself
 * (worldInsets "screen"). The page hands the kit the island's challenges in island order: on /island/[id] all
 * of them, read here on the server (lib/ui/kitChallenges.ts); on /dev/island/[id] the ones the FIXTURE kit can
 * answer (lib/ui/kit/fixtureChallenges.ts). The kit opens the one ?challenge= names, else the first not yet
 * passed (useOpenChallenge). kitKind is the kit the route's provider hands out: "live" or "fixture". A server
 * component; the kit is a client child, given only plain data. The live page also hands over the lessons of this island and no
 * other (lib/ui/islandLessons.ts).
 */
import type { ReactElement } from "react";
import { AppShell } from "@/components/screens/AppShell";
import type { IslandEntry } from "@/components/world/islands/registry";
import type { IslandId } from "@/fixtures/engine/first-pass/types";
import type { ShellArrangement } from "@/lib/design/theme.mjs";
import type { KitChallenge } from "@/lib/ui/kit/challenge";
import { fixtureChallenges } from "@/lib/ui/kit/fixtureChallenges";
import { kitChallenges } from "@/lib/ui/kitChallenges";
import { kitFontVariable } from "@/lib/ui/kitFont";
import type { RunKitKind } from "@/lib/ui/run/runKit";
import type { Lesson } from "@/lib/ui/lessonSteps";
import type { ExplainCard } from "@/lib/ui/explainCards";
import type { ChallengeAnswer } from "@/lib/ui/islandAnswers";
import type { SqlLesson } from "@/lib/ui/sqlTypes";
import { KitIslandRoot } from "./KitIslandRoot";

export interface KitIslandPageProps {
  readonly island: IslandEntry;
  /** The kit the route's provider hands out. */
  readonly kitKind: RunKitKind;
  /** The island's lessons by concept code, read on the server for this island only (lib/ui/islandLessons.ts); the dev pages hold none. */
  readonly lessons?: Readonly<Record<string, Lesson | SqlLesson>>;
  /** The island's "Bossy explains" cards by concept code, read on the server for this island only (lib/ui/islandCards.ts); the dev pages read the island's own file too. */
  readonly cards?: Readonly<Record<string, ExplainCard>>;
  /** The island's answers for the Show me button, by challenge id (lib/ui/islandAnswers.ts); the dev pages hold none, so no Show me there. */
  readonly answers?: Readonly<Record<string, ChallengeAnswer>>;
  /** The island's database challenges (Archive Tower), in island order, after its Java ones; the kit shows them on the database screen. */
  readonly sqlChallenges?: readonly KitChallenge[];
  /** The page's ?challenge= value, or null when there is none. */
  readonly challengeParam?: string | null;
  /** The page's ?step= value (a lesson step id), or null. */
  readonly stepParam?: string | null;
  /** Dev pages only; the kit has no panels, so it changes nothing on screen. */
  readonly arrangement?: ShellArrangement;
  /**
   * Dev pages only (?challenges=<island> on /dev/island/<id>): hold ANOTHER island's challenges over this island's world, so the
   * clipboard's file tabs can be pictured for Clockwork Workshop and Harbor Warehouse before their worlds are in the game.
   */
  readonly challengesFrom?: IslandId;
}

/** The live kit runs every challenge; the FIXTURE kit answers only the ones its fixture catalog holds. */
function challengesFor(island: IslandEntry, kitKind: RunKitKind): readonly KitChallenge[] {
  return kitKind === "live" ? kitChallenges(island.id) : fixtureChallenges(island.id);
}

export function KitIslandPage({ island, kitKind, lessons = {}, cards = {}, answers = {}, sqlChallenges = [], challengeParam = null, stepParam = null, arrangement, challengesFrom }: KitIslandPageProps): ReactElement {
  const own = challengesFrom === undefined ? challengesFor(island, kitKind) : kitChallenges(challengesFrom);
  const challenges = sqlChallenges.length === 0 ? own : [...own, ...sqlChallenges];
  if (challenges.length === 0) throw new Error(`island "${island.id}" has no challenges for the kit to hold`);
  return (
    <AppShell world topBar={false} worldInsets="screen" arrangement={arrangement}>
      <div className={kitFontVariable}>
        <KitIslandRoot
          lessons={lessons}
          cards={cards}
          answers={answers}
          stepParam={stepParam}
          island={{ id: island.id, name: island.name, order: island.order }}
          challenges={challenges}
          challengeParam={challengeParam}
          kitKind={kitKind}
        />
      </div>
    </AppShell>
  );
}
