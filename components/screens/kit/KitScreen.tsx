"use client";

import type { ReactElement } from "react";
import { cx } from "@/lib/ui/cx";
import { CodeClipboard, type CodeClipboardProps } from "./CodeClipboard";
import { SkyPlate, SoundPlate, type SkyPlateProps, type SoundPlateProps } from "./Plates";
import { Veil } from "./Veil";
import { ResultsSheet, type ResultsSheetProps } from "./ResultsSheet";
import { RunPlank, type RunPlankProps } from "./RunPlank";
import { ResultsBoard, type ResultsBoardProps } from "./ResultsBoard";
import { CoinsSign, CropsSign, IslandSign, LevelSign, ObjectiveTicket, type IslandSignProps, type LevelSignProps, type ObjectiveTicketProps } from "./Signs";
import { HelpLabel, ViewControls, type ViewControlsProps } from "./ViewControls";
import styles from "./kit.module.css";
import boardStyles from "./resultsBoard.module.css";

const s = styles;

export interface KitScreenProps {
  readonly island: IslandSignProps;
  readonly objective: ObjectiveTicketProps;
  readonly level: LevelSignProps["level"];
  /** null shows a dash: not counted yet. */
  readonly coins: number | null;
  readonly crops: number | null;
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
  /** The results board on trial (?board=): the sheet under the goal ticket or the board on the stage; null or omitted: none. */
  readonly board?: ResultsBoardProps | null;
}

/** The goal ticket, with the board's sheet clipped under it when that look is on. */
function GoalTicket({ objective, board }: { readonly objective: ObjectiveTicketProps; readonly board: ResultsBoardProps | null }): ReactElement {
  if (board?.variant !== "sheet") return <ObjectiveTicket {...objective} />;
  return (
    <div className={boardStyles.holder}>
      <ObjectiveTicket {...objective} />
      <ResultsBoard {...board} />
    </div>
  );
}

/**
 * The whole Foreman's kit screen over the world: pure layout of the pieces, no stores. The font variables
 * (lib/ui/kitFont.ts and lib/ui/fonts.ts) come from a parent element.
 */
export function KitScreen(props: KitScreenProps): ReactElement {
  const { island, objective, level, coins, crops, sky, sound, code, run, results, view, veil = null, reduce = false, board = null } = props;
  return (
    <>
    <div className={cx(s.root, reduce && s.reduce)} inert={veil !== null} data-kit-root>
      <header className={s.top}>
        <div className={s["top-left"]}>
          <IslandSign {...island} />
          <GoalTicket objective={objective} board={board} />
        </div>
        <div className={s["top-right"]}>
          <LevelSign level={level} reduced={reduce} />
          <CoinsSign value={coins} reduced={reduce} />
          <CropsSign value={crops} reduced={reduce} />
          <SkyPlate {...sky} />
          <SoundPlate {...sound} />
        </div>
      </header>
      <CodeClipboard {...code} />
      <RunPlank {...run} reduced={reduce} away={run.away ?? results.open} />
      <ResultsSheet {...results} reduced={reduce} />
      {board?.variant === "stage" && <ResultsBoard {...board} />}
      <div className={s.bl}>
        <ViewControls {...view} />
        <HelpLabel />
      </div>
    </div>
    <Veil title={island.name} veil={veil} reduce={reduce} />
    </>
  );
}
