/** The five ruled pairs and every usage pair, with ratios computed from the hex values. */
import type { ReactElement } from "react";
import tokens from "@/lib/design/tokens.json";
import { WCAG_AA_TEXT, listContrastPairs, listUsagePairs, meetsRuling, roundRatio } from "@/lib/design/contrast";
import { deriveTheme } from "@/lib/design/theme.mjs";
import { cx } from "@/lib/ui/cx";
import { GALLERY_COPY } from "./copy";

const RATIO_DECIMALS = 2;
const theme = deriveTheme(tokens);
const HEX = new Map([...theme.colors, ...theme.tints].map((color) => [color.name, color.hex]));

const CELL = "border-b border-surface-3 py-2 pr-6 align-middle font-ui text-ui-sm text-ink-dim";
const HEAD = "border-b border-surface-3 pb-2 pr-6 text-left font-ui text-ui-xs font-semibold text-muted";

function hexOf(name: string): string {
  const hex = HEX.get(name);
  if (!hex) throw new Error(`"${name}" is not a theme colour`);
  return hex;
}

interface PairChipProps {
  readonly foreground: string;
  readonly background: string;
  /** Text pairs show "Aa"; non-text pairs (rings, bars, thumbs) show a bar, never text below 4.5:1. */
  readonly isText: boolean;
}

function PairChip({ foreground, background, isText }: PairChipProps): ReactElement {
  return (
    <span className="inline-flex items-center gap-3">
      <span
        aria-hidden="true"
        className="inline-flex h-8 w-11 items-center justify-center rounded-sm font-ui text-ui-md font-semibold shadow-raised"
        style={{ color: hexOf(foreground), backgroundColor: hexOf(background) }}
      >
        {isText ? "Aa" : <span className="h-1 w-6 rounded-pill" style={{ backgroundColor: hexOf(foreground) }} />}
      </span>
      <span className="font-code text-code-sm text-ink">
        {foreground} / {background}
      </span>
    </span>
  );
}

function Verdict({ pass }: { readonly pass: boolean }): ReactElement {
  const { pass: passText, fail } = GALLERY_COPY.contrast;
  return <span className={cx("font-ui text-ui-sm font-semibold", pass ? "text-ok-text" : "text-err-text")}>{pass ? passText : fail}</span>;
}

export function ContrastTables(): ReactElement {
  const copy = GALLERY_COPY.contrast;
  return (
    <div className="flex flex-col gap-10">
      <table className="w-full border-collapse">
        <caption className="pb-3 text-left font-ui text-ui-sm text-ink-dim">{copy.ruledCaption}</caption>
        <thead>
          <tr>
            {[copy.pair, copy.required, copy.computed, copy.result].map((head) => (
              <th key={head} scope="col" className={HEAD}>{head}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {listContrastPairs().map((pair) => (
            <tr key={pair.id} data-pair={pair.id}>
              <td className={CELL}><PairChip foreground={pair.foreground} background={pair.background} isText /></td>
              <td className={cx(CELL, "font-code tabular-nums")}>{pair.required.toFixed(RATIO_DECIMALS)}</td>
              <td className={cx(CELL, "font-code tabular-nums text-ink")}>{roundRatio(pair.ratio).toFixed(RATIO_DECIMALS)}</td>
              <td className={CELL}><Verdict pass={meetsRuling(pair)} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      <table className="w-full border-collapse">
        <caption className="pb-3 text-left font-ui text-ui-sm text-ink-dim">{copy.usageCaption}</caption>
        <thead>
          <tr>
            {[copy.pair, copy.use, copy.required, copy.computed, copy.result].map((head) => (
              <th key={head} scope="col" className={HEAD}>{head}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {listUsagePairs().map((pair) => (
            <tr key={`${pair.foreground}/${pair.background}`}>
              <td className={CELL}><PairChip foreground={pair.foreground} background={pair.background} isText={pair.minimum >= WCAG_AA_TEXT} /></td>
              <td className={CELL}>{pair.use}</td>
              <td className={cx(CELL, "font-code tabular-nums")}>{pair.minimum.toFixed(RATIO_DECIMALS)}</td>
              <td className={cx(CELL, "font-code tabular-nums text-ink")}>{pair.ratio.toFixed(RATIO_DECIMALS)}</td>
              <td className={CELL}><Verdict pass={pair.ratio >= pair.minimum} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
