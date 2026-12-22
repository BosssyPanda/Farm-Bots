import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { Suspense, type ReactElement } from "react";
import { BlockyDevWorld } from "@/components/world/dev/BlockyDevWorld";
import { BLOCKY_DEV_STRINGS as S } from "@/components/world/dev/blockyDevStrings";
import type { DevRunFixture } from "@/components/world/dev/devRunPlayer";

export const metadata: Metadata = {
  title: S.title,
  robots: { index: false, follow: false },
};

const DEFAULT_RUN_ISLAND = "home-farm";

/** The captured real engine runs of Market Town (each file has a `.meta.json` sidecar that says so), by challenge id. */
function readRuns(islandId: string): DevRunFixture[] {
  const dir = path.join(process.cwd(), "fixtures", "engine", islandId);
  if (!/^[a-z0-9-]+$/.test(islandId) || !existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith(".json") && !name.endsWith(".meta.json"))
    .sort()
    .map((name) => {
      const parsed: unknown = JSON.parse(readFileSync(path.join(dir, name), "utf8"));
      const { passed, run } = parsed as { passed: boolean; run: DevRunFixture["run"] };
      return { id: name.replace(/\.json$/, ""), passed, run };
    });
}

/** The world-only dev page: the approved block island with the look sample's scripted demo run, for look checks. */
export default async function BlockyDevPage({ searchParams }: { readonly searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>> }): Promise<ReactElement> {
  const island = (await searchParams).island;
  const runs = readRuns(typeof island === "string" ? island : DEFAULT_RUN_ISLAND);
  return (
    <Suspense fallback={<p>{S.loading}</p>}>
      <BlockyDevWorld runs={runs} />
    </Suspense>
  );
}
