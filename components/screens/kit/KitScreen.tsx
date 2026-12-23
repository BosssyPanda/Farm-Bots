"use client";

import { useEffect, useLayoutEffect, useRef, type ReactElement, type ReactNode, type RefObject } from "react";
import { cx } from "@/lib/ui/cx";
import type { KitBoard } from "@/lib/ui/kit/board";
import { CodeClipboard, type CodeClipboardProps } from "./CodeClipboard";
import { SkyPlate, SoundPlate, type SkyPlateProps, type SoundPlateProps } from "./Plates";
import { Veil } from "./Veil";
import { ResultsSheet, type ResultsSheetProps } from "./ResultsSheet";
import { RunPlank, type RunPlankProps } from "./RunPlank";
import { ResultsBoard } from "./ResultsBoard";
import { CoinsSign, CropsSign, IslandSign, LevelSign, ObjectiveTicket, type IslandSignProps, type LevelSignProps, type ObjectiveTicketProps } from "./Signs";
import { MenuTags } from "./MenuTags";
import { HelpLabel, ViewControls, type ViewControlsProps } from "./ViewControls";
import styles from "./kit.module.css";

const s = styles;

export interface KitScreenProps {
  readonly island: IslandSignProps;
  /** The island's menu holds a "My farm" line (Home Farm once First Sprout is passed; never on the farm page itself). */
  readonly farmMenu?: boolean;
  readonly objective: ObjectiveTicketProps;
  readonly level: LevelSignProps["level"];
  /** null shows a dash: not counted yet. */
  readonly coins: number | null;
  readonly crops: number | null;
  /** "run": a program runs and the sign counts its harvest; "all" (default): every crop ever harvested. */
  readonly cropsMode?: "run" | "all";
  readonly sky: SkyPlateProps;
  readonly sound: SoundPlateProps;
  readonly code: CodeClipboardProps;
  readonly run: RunPlankProps;
  readonly results: ResultsSheetProps;
  readonly view: ViewControlsProps;
  /** Shows the loading veil with this status line and makes the screen inert; null hides it. */
  readonly veil?: { readonly text: string } | null;
  /** The in-game motion setting is Reduce: applies the reduced-motion rules whatever the OS says. */
  readonly reduce?: boolean;
  /** The results board of a method challenge (the signboard at the bottom left); null or omitted on a drone challenge. */
  readonly board?: KitBoard | null;
  /** More pieces over the world, inside the kit (the database screen's Tables sheet); omitted for none. */
  readonly children?: ReactNode;
}

/**
 * The task sign grows downward with its text (1, 2 or 3 lines), so what hangs below it moves down: the sign's bottom edge,
 * plus a 16 px gap, goes to the root as --sign-bottom (kit.module.css .dock). In a small window the sign ends before the
 * clipboard begins: then nothing moves down, and the clipboard keeps the room (4 answers, a sentence, more code lines).
 * Measured after every render (a new step or hint changes the text) and when the window is resized (it re-wraps).
 */
function useSignBottom(root: RefObject<HTMLDivElement | null>): void {
  useLayoutEffect(() => measureSignBottom(root.current));
  useEffect(() => {
    const onResize = (): void => measureSignBottom(root.current);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [root]);
}

function measureSignBottom(node: HTMLDivElement | null): void {
  const sign = node?.querySelector<HTMLElement>('[data-kit-part="objective"]') ?? null;
  if (node === null || sign === null) return;
  const dock = node.querySelector<HTMLElement>("[data-kit-dock]");
  const box = sign.getBoundingClientRect();
  const beside = dock !== null && box.right + 16 <= dock.getBoundingClientRect().left;
  const bottom = beside ? "0px" : `${Math.ceil(box.bottom + 16)}px`;
  if (node.style.getPropertyValue("--sign-bottom") !== bottom) node.style.setProperty("--sign-bottom", bottom);
}

/**
 * The whole Foreman's kit screen over the world: pure layout of the pieces, no stores. The font variables
 * (lib/ui/kitFont.ts and lib/ui/fonts.ts) come from a parent element.
 */
export function KitScreen(props: KitScreenProps): ReactElement {
  const { island, farmMenu = false, objective, level, coins, crops, cropsMode = "all", sky, sound, code, run, results, view, veil = null, reduce = false, board = null, children = null } = props;
  const root = useRef<HTMLDivElement>(null);
  useSignBottom(root);
  return (
    <>
    <div ref={root} className={cx(s.root, reduce && s.reduce)} inert={veil !== null} data-kit-root>
      <header className={s.top}>
        <div className={s["top-left"]}>
          <div className={s["island-slot"]}>
            <IslandSign kicker={island.kicker} name={island.name} />
            <MenuTags islandId={island.id} farm={farmMenu} />
          </div>
          <ObjectiveTicket {...objective} />
        </div>
        <div className={s["top-right"]}>
          <LevelSign level={level} reduced={reduce} />
          <CoinsSign value={coins} reduced={reduce} />
          <CropsSign value={crops} reduced={reduce} mode={cropsMode} />
          <SkyPlate {...sky} />
          <SoundPlate {...sound} />
        </div>
      </header>
      <CodeClipboard {...code} />
      <RunPlank {...run} reduced={reduce} away={run.away ?? results.open} />
      <ResultsSheet {...results} reduced={reduce} />
      {board !== null && <ResultsBoard board={board} />}
      <div className={s.bl}>
        <ViewControls {...view} />
        <HelpLabel />
      </div>
      {children}
    </div>
    <Veil title={island.name} veil={veil} reduce={reduce} />
    </>
  );
}
