import type { Metadata } from "next";
import { Suspense, type ReactElement } from "react";
import { WorldDevTool } from "@/components/world/dev/WorldDevTool";
import { WORLD_STRINGS } from "@/components/world/worldStrings";
import { loadDevEnvelopes } from "../playback/envelopes";
import { loadWorldDevFixtures } from "./devFixtures";

export const metadata: Metadata = {
  title: WORLD_STRINGS.devTitle,
  robots: { index: false, follow: false },
};

/**
 * Reads the handoff fixtures on the server (at build time: the page is static) and hands them to the tool.
 * The tool reads `?island=` on the client, so it renders inside a Suspense boundary.
 */
export default function WorldDevPage(): ReactElement {
  return (
    <Suspense fallback={<p>{WORLD_STRINGS.loading}</p>}>
      <WorldDevTool envelopes={loadDevEnvelopes()} fixtures={loadWorldDevFixtures()} />
    </Suspense>
  );
}
