import type { Metadata } from "next";
import type { ReactElement } from "react";
import { PlaybackDevTool } from "@/components/world/dev/PlaybackDevTool";
import { PLAYBACK_DEV_STRINGS } from "@/components/world/dev/strings";
import { loadDevEnvelopes } from "./envelopes";

export const metadata: Metadata = {
  title: PLAYBACK_DEV_STRINGS.title,
  robots: { index: false, follow: false },
};

/** Reads the handoff fixtures on the server (at build time: the page is static) and hands them to the tool. */
export default function PlaybackDevPage(): ReactElement {
  return <PlaybackDevTool envelopes={loadDevEnvelopes()} />;
}
