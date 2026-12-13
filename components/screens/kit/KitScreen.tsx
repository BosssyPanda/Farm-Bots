import type { ReactElement } from "react";
import { cx } from "@/lib/ui/cx";
import { CodeClipboard, type CodeClipboardProps } from "./CodeClipboard";
import { SkyPlate, SoundPlate, type SkyPlateProps, type SoundPlateProps } from "./Plates";
import { ResultsSheet, type ResultsSheetProps } from "./ResultsSheet";
import { RunPlank, type RunPlankProps } from "./RunPlank";
import { CoinsSign, CropsSign, IslandSign, LevelSign, ObjectiveTicket, type IslandSignProps, type LevelSignProps, type ObjectiveTicketProps } from "./Signs";
import { HelpLabel, ViewControls, type ViewControlsProps } from "./ViewControls";
import styles from "./kit.module.css";

const s = styles;

export interface KitScreenProps {
  readonly island: IslandSignProps;
  readonly objective: ObjectiveTicketProps;
  readonly level: LevelSignProps;
  /** null shows a dash: not counted yet. */
  readonly coins: number | null;
  readonly crops: number | null;
  readonly sky: SkyPlateProps;
  readonly sound: SoundPlateProps;
  readonly code: CodeClipboardProps;
  readonly run: RunPlankProps;
  readonly results: ResultsSheetProps;
  readonly view: ViewControlsProps;
  /** The in-game motion setting is Reduce: applies the reduced-motion rules whatever the OS says. */
  readonly reduce?: boolean;
}

/**
 * The whole Foreman's kit screen over the world: pure layout of the pieces, no stores. The font variables
 * (lib/ui/kitFont.ts and lib/ui/fonts.ts) come from a parent element.
 */
export function KitScreen(props: KitScreenProps): ReactElement {
  const { island, objective, level, coins, crops, sky, sound, code, run, results, view, reduce = false } = props;
  return (
    <div className={cx(s.root, reduce && s.reduce)} data-kit-root>
      <header className={s.top}>
        <div className={s["top-left"]}>
          <IslandSign {...island} />
          <ObjectiveTicket {...objective} />
        </div>
        <div className={s["top-right"]}>
          <LevelSign {...level} />
          <CoinsSign value={coins} reduced={reduce} />
          <CropsSign value={crops} reduced={reduce} />
          <SkyPlate {...sky} />
          <SoundPlate {...sound} />
        </div>
      </header>
      <CodeClipboard {...code} />
      <RunPlank {...run} away={run.away ?? results.open} />
      <ResultsSheet {...results} />
      <div className={s.bl}>
        <ViewControls {...view} />
        <HelpLabel />
      </div>
    </div>
  );
}
