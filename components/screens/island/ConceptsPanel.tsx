"use client";
/**
 * The island view's "Concepts" column (brief-ui-w2 step 6), a panel in the AppShell's left slot
 * under the island bar: each IB code with its working title and its status from the save (none while
 * the save is not read or would not load), under the FIXTURE chip and its tab-only line.
 * From 1440 px it fills the slot below the bar; from 1024 to 1439 px it is a drawer over the
 * slot, opened by the "Concepts" button (cockpit store drawerOpen). Opening moves focus to the
 * drawer's close button; closing (button or Escape) returns it to "Concepts". Leaving the island
 * closes the drawer. It shows and hides at once: no motion.
 */
import { useEffect, useRef, type KeyboardEvent, type ReactElement } from "react";
import { FixtureChip, FixtureTabLine } from "@/components/screens/FixtureChip";
import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";
import type { IbCode } from "@/fixtures/engine/first-pass/types";
import { selectDrawerOpen, setDrawerOpen, toggleDrawer, useCockpitStore } from "@/lib/stores/cockpit";
import { cx } from "@/lib/ui/cx";
import type { ConceptStatus } from "@/lib/ui/saveProgress";
import shell from "../shell.module.css";
import { ISLAND_COPY } from "./copy";

export interface ConceptRow {
  readonly code: IbCode;
  readonly title: string;
  /** null while the save is not read or would not load. */
  readonly status: ConceptStatus | null;
  /** Clean passes counted toward the gold stamp (3 earn it); null while the save is not read. */
  readonly credits?: number | null;
}

const PANEL_ID = "fb-concepts";
const HEADING_ID = "fb-concepts-heading";
/**
 * The column scrolls, so it takes keyboard focus itself (axe scrollable-region-focusable), with
 * the inset ring: flush with the window edge, an outer ring would be clipped. The open drawer
 * covers the slot at the overlay layer.
 */
const COLUMN = cx(
  shell.panel,
  "flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto border-r border-surface-3 bg-surface p-5 focus-visible:focus-ring-inset",
  "max-wide:absolute max-wide:inset-0 max-wide:z-(--fb-z-overlay) max-wide:shadow-overlay",
);

function ConceptList({ rows }: { readonly rows: readonly ConceptRow[] }): ReactElement {
  return (
    <ol className="flex flex-col gap-1">
      {rows.map((row) => (
        <li key={row.code} className="flex items-start justify-between gap-3 rounded-md bg-surface-2 px-3 py-2">
          <span className="flex min-w-0 flex-col gap-0.5">
            <code className="font-code text-code-sm text-ink">{row.code}</code>
            <span className="font-ui text-ui-sm text-ink-dim">{row.title}</span>
          </span>
          <span data-status={row.status ?? undefined} className="shrink-0 pt-0.5 font-ui text-ui-xs text-muted">
            {row.status === null ? null : ISLAND_COPY.status[row.status]}
            {row.status === "mastered" ? (
              <span data-gold-stamp="" className="ml-1 inline-block rounded-full border border-[#7A5410] bg-[#E0A526] px-1.5 text-[#4A3008]">{ISLAND_COPY.goldStamp}</span>
            ) : row.credits ? (
              <span data-credit-marks="" aria-label={ISLAND_COPY.creditMarks(Math.min(row.credits, 2))} className="ml-1">{"●".repeat(Math.min(row.credits, 2))}{"○".repeat(3 - Math.min(row.credits, 2))}</span>
            ) : null}
          </span>
        </li>
      ))}
    </ol>
  );
}

export function ConceptsPanel({ rows }: { readonly rows: readonly ConceptRow[] }): ReactElement {
  const open = useCockpitStore(selectDrawerOpen);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => () => setDrawerOpen(false), []);
  useEffect(() => {
    if (open) closeRef.current?.focus();
  }, [open]);
  const close = (): void => {
    setDrawerOpen(false);
    toggleRef.current?.focus();
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
    if (event.key !== "Escape" || !open) return;
    event.stopPropagation();
    close();
  };
  return (
    <>
      <div className={cx(shell.interactive, "m-4 self-start wide:hidden")}>
        <Button ref={toggleRef} size="sm" onClick={toggleDrawer} aria-expanded={open} aria-controls={PANEL_ID}>
          {ISLAND_COPY.concepts}
        </Button>
      </div>
      <aside
        id={PANEL_ID}
        role="region"
        aria-labelledby={HEADING_ID}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        className={cx(COLUMN, !open && "max-wide:hidden")}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id={HEADING_ID} className="font-display text-display-sm text-ink">
            {ISLAND_COPY.concepts}
          </h2>
          <IconButton ref={closeRef} icon="close" label={ISLAND_COPY.closeConcepts} size="sm" onClick={close} className="wide:hidden" />
        </div>
        <FixtureChip className="self-start" />
        <FixtureTabLine />
        <ConceptList rows={rows} />
      </aside>
    </>
  );
}
