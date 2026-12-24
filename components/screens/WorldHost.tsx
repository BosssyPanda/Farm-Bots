"use client";
/**
 * The world layer the root layout keeps mounted on the map, the island pages and beside the paper pages.
 *
 * In a file of its own, without a CSS module: a module reached from the root layout loads before the .ds base in a finished
 * build, and the base's text colour and size then win over the pages' own (cream text on cream paper). tests/ui/stageMount.test.ts
 * holds this.
 */
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, type ReactElement, type ReactNode } from "react";
import { DsRoot } from "@/components/ui/DsRoot";
import { usePlainStage } from "@/lib/stores/plainStage";
import { connectSkinToStorage } from "@/lib/ui/skinSync";
import type { OpenIslands } from "@/lib/ui/availability";
import { TitleHoldLayer } from "./TitleHoldLayer";
import { LazyWorldStage } from "./worldStage";

/**
 * True where the root layout's WorldHost keeps the stage mounted (the map and the island pages), so a page's own shell
 * draws no world layer there: going from the map to an island (Play, the Map button) never unmounts the canvas, the
 * world cache or the camera director, which is what lets the camera go down into the same running island.
 */
const WorldHostedContext = createContext(false);

export const useWorldHosted = (): boolean => useContext(WorldHostedContext);

/** The pages the persistent stage lives under: /map, /island/<id>, /settings and /shop (the island beside the paper). Every other page mounts its own layer. */
export function isHostedPath(pathname: string): boolean {
  return pathname === "/map" || pathname === "/settings" || pathname === "/farm" || pathname === "/shop" || pathname === "/words" || pathname.startsWith("/island/");
}

/** The pages where the running island stands beside the paper: settings, and an island that is not open (its coming-soon page). */
function isPlainPath(pathname: string, openIslands: OpenIslands, closed: string | null): boolean {
  if (pathname === "/settings" || pathname === "/shop" || pathname === "/words") return true;
  if (!pathname.startsWith("/island/")) return false;
  const id = pathname.slice("/island/".length);
  return id === closed || !(openIslands as ReadonlyArray<string>).includes(id);
}

/** Mounted once by the root layout. Hosts the stage on the map and the island pages and tells their shells not to. */
export function WorldHost({ openIslands, children }: { readonly openIslands: OpenIslands; readonly children?: ReactNode }): ReactElement {
  const pathname = usePathname();
  const hosted = isHostedPath(pathname);
  const closed = usePlainStage((state) => state.closed);
  const plain = isPlainPath(pathname, openIslands, closed);
  const drawn = usePlainStage((state) => state.ready);
  // Bossy wears the skin the save names, on every page (the live kit takes over on the player routes).
  useEffect(() => connectSkinToStorage(), []);
  return (
    <WorldHostedContext.Provider value={hosted}>
      {hosted && (
        <DsRoot>
          {/* From 1024 px on. Beside the paper of a plain page it takes no pointer: the wheel scrolls the paper. */}
          <div data-layer="world" className="fixed inset-0 max-laptop:hidden" style={{ zIndex: "var(--fb-z-world)", pointerEvents: plain ? "none" : undefined }}>
            <LazyWorldStage openIslands={openIslands} />
          </div>
        </DsRoot>
      )}
      {/* While the stage lives here, the page shell's own backdrop is clear (shell.module.css), so the world shows through it. */}
      <div style={{ display: "contents" }} data-world-hosted={hosted ? "true" : undefined} data-plain-ready={plain && drawn ? "true" : undefined}>
        {children}
      </div>
      <TitleHoldLayer />
    </WorldHostedContext.Provider>
  );
}
