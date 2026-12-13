"use client";
/**
 * The island view's "Concepts" column (brief-ui-w2 step 6): each IB code with
 * its working title and status, under the FIXTURE chip. From 1440 px it is a
 * 320 px column (w-80, so it grows with the text size); from 1024 to 1439 px it is a drawer over the scene, opened
 * by the "Concepts" button (cockpit store drawerOpen). Opening moves focus to the
 * drawer's close button; closing (button or Escape) returns it to "Concepts".
 * Leaving the island closes the drawer. It shows and hides at once: no motion.
 */
import { useEffect, useRef, type KeyboardEvent, type ReactElement } from "react";
import { FixtureChip } from "@/components/screens/FixtureChip";
import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";
import type { IbCode } from "@/fixtures/engine/first-pass/types";
import { selectDrawerOpen, setDrawerOpen, toggleDrawer, useCockpitStore } from "@/lib/stores/cockpit";
import { cx } from "@/lib/ui/cx";
import type { ConceptStatus } from "@/lib/ui/progress";
import { ISLAND_COPY } from "./copy";

export interface ConceptRow {
  readonly code: IbCode;
  readonly title: string;
  readonly status: ConceptStatus;
}

const PANEL_ID = "fb-concepts";
const HEADING_ID = "fb-concepts-heading";
/** The column scrolls, so it takes keyboard focus itself (axe scrollable-region-focusable). */
const COLUMN =
  "flex w-80 shrink-0 flex-col gap-4 overflow-y-auto border-r border-surface-3 bg-surface p-5 focus-visible:focus-ring " +
  "max-wide:absolute max-wide:inset-y-0 max-wide:left-0 max-wide:z-20 max-wide:shadow-overlay";

function ConceptList({ rows }: { readonly rows: readonly ConceptRow[] }): ReactElement {
  return (
    <ol className="flex flex-col gap-1">
      {rows.map((row) => (
        <li key={row.code} className="flex items-start justify-between gap-3 rounded-md bg-surface-2 px-3 py-2">
          <span className="flex min-w-0 flex-col gap-0.5">
            <code className="font-code text-code-sm text-ink">{row.code}</code>
            <span className="font-ui text-ui-sm text-ink-dim">{row.title}</span>
          </span>
          <span className="shrink-0 pt-0.5 font-ui text-ui-xs text-muted">{ISLAND_COPY.status[row.status]}</span>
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
      <div className="absolute top-4 left-4 z-10 wide:hidden">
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
        <ConceptList rows={rows} />
      </aside>
    </>
  );
}
