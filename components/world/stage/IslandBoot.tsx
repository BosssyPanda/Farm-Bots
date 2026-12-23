import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { ReactElement } from "react";
import { getIsland, type IslandId } from "@/components/world/islands/registry";
import { backdropColours } from "./islandBackdrop";
import { NAME, POST, SIGN } from "./bootStyle";

/**
 * The first moment of an island's page (order loading-v2): in the page's own HTML, before any script, the island's sky, its
 * blocky clouds and the name sign cover the window, so the game's signs, card and buttons are never seen over an empty sky.
 * The client takes it away when the loading page (IslandLoading) has taken over, when the island is drawn at once, or where
 * there is no loading page (no 3D, a closed island). The sign's font is inline data (the Fredoka subset in lib/ui/font-files),
 * so nothing waits for a font file. A server component with inline styles only: no CSS module (tests/ui/stageMount.test.ts).
 */
const FONT = readFileSync(join(process.cwd(), "lib/ui/font-files/fredoka-latin.woff2")).toString("base64");
const CSS = `@font-face{font-family:FbBoot;src:url(data:font/woff2;base64,${FONT}) format("woff2");font-weight:300 700;font-display:block}@media (max-width:1023px){#island-boot{display:none}}`;

export function IslandBoot({ islandId }: { readonly islandId: IslandId }): ReactElement {
  const [top, middle, bottom] = backdropColours(islandId);
  const name = getIsland(islandId).name;
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div
        id="island-boot"
        aria-hidden="true"
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 9001,
          background: `url(/loading/${islandId}/clouds.webp) center bottom / auto 100% no-repeat, linear-gradient(to bottom, ${top}, ${middle}, ${bottom})`,
        }}
      >
        <div style={SIGN}>
          <p style={NAME}>{name}</p>
          <span style={POST} />
        </div>
      </div>
    </>
  );
}

