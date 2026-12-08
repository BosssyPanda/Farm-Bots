import type { Metadata } from "next";
import type { ReactElement } from "react";
import { WorldDevTool } from "@/components/world/dev/WorldDevTool";
import { WORLD_STRINGS } from "@/components/world/worldStrings";
import { loadDevEnvelopes } from "../playback/envelopes";

export const metadata: Metadata = {
  title: WORLD_STRINGS.devTitle,
  robots: { index: false, follow: false },
};

/** Reads the handoff fixtures on the server (at build time: the page is static) and hands them to the scene. */
export default function WorldDevPage(): ReactElement {
  return <WorldDevTool envelopes={loadDevEnvelopes()} />;
}
