import type { ReactElement } from "react";
import { getIsland, type IslandId } from "@/components/world/islands/registry";
import { backdropColours } from "./islandBackdrop";
import { NAIL, NAILS, nameStyle, POST, SIGN } from "./bootStyle";

/**
 * The first moment of an island's page (order loading-v2): in the page's own HTML, before any script, the island's sky, its
 * blocky clouds and the name sign cover the window, so the game's signs, card and buttons are never seen over an empty sky.
 * The client takes it away when the loading page (IslandLoading) has taken over, when the island is drawn at once, or where
 * there is no loading page (no 3D, a closed island). The sign's name is a picture
 * so nothing waits for a font file. A server component with inline styles only: no CSS module (tests/ui/stageMount.test.ts).
 */
const CSS = "@media (max-width:1023px){#island-boot{display:none}}";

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
          {NAILS.map((n, i) => (
            <span key={i} style={{ ...NAIL, ...n }} />
          ))}
          {/* eslint-disable-next-line @next/next/no-img-element -- a small fixed picture, no layout shift */}
          <img src={`/loading/${islandId}/name.webp`} alt={name} style={nameStyle(islandId)} />
          <span style={POST} />
        </div>
      </div>
    </>
  );
}

