"use client";
/**
 * ARIA tabs (WAI-ARIA APG, automatic activation): one tab stop on the selected
 * tab; arrows select and focus the next tab and wrap; Home and End jump. Panels
 * are labelled by their tab and hidden when not selected. The accent underline
 * slides with a shared-layout spring; under reduced motion it jumps.
 */
import { motion } from "motion/react";
import { useId, useRef, type KeyboardEvent, type ReactElement, type ReactNode } from "react";
import { cx } from "@/lib/ui/cx";
import { SPRING_BACK } from "@/lib/ui/feel";
import { rovingTarget } from "./rovingKeys";

const LIST = "flex items-end gap-1 border-b border-surface-3";
const TAB =
  "relative inline-flex h-10 items-center rounded-t-sm px-3 font-ui text-ui-md font-semibold text-ink-dim " +
  "hover:text-ink data-[force-state=hover]:text-ink data-[selected=true]:text-ink " +
  "focus-visible:z-10 focus-visible:focus-ring data-[force-state=focus]:z-10 data-[force-state=focus]:focus-ring";
const UNDERLINE = "absolute inset-x-3 -bottom-px h-0.5 rounded-pill bg-accent";
const PANEL = "rounded-md pt-4 focus-visible:focus-ring";

export interface TabItem {
  /** Unique within the tab list; used in element ids. */
  readonly id: string;
  readonly label: string;
  readonly content: ReactNode;
}

export interface TabsProps {
  /** Names the tab list for assistive tech. */
  readonly label: string;
  readonly items: readonly TabItem[];
  readonly value: string;
  readonly onChange: (id: string) => void;
  /** Pins hover or focus on chosen tabs for the /dev/ui gallery. */
  readonly forceStates?: Readonly<Partial<Record<string, "hover" | "focus">>>;
  readonly className?: string;
}

export function Tabs({ label, items, value, onChange, forceStates, className }: TabsProps): ReactElement {
  const base = useId();
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const selected = items.findIndex((item) => item.id === value);
  if (selected < 0) throw new Error(`Tabs "${label}": value "${value}" is not one of the tabs`);
  const tabId = (id: string): string => `${base}-tab-${id}`;
  const panelId = (id: string): string => `${base}-panel-${id}`;
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const target = rovingTarget(event.key, selected, items.length);
    if (target === null) return;
    event.preventDefault();
    onChange(items[target].id);
    tabs.current[target]?.focus();
  };
  return (
    <div className={cx("flex flex-col", className)}>
      <div role="tablist" aria-label={label} className={LIST} onKeyDown={handleKeyDown}>
        {items.map((item, index) => (
          <button
            key={item.id}
            ref={(node) => {
              tabs.current[index] = node;
            }}
            type="button"
            role="tab"
            id={tabId(item.id)}
            aria-selected={index === selected}
            aria-controls={panelId(item.id)}
            tabIndex={index === selected ? 0 : -1}
            data-selected={index === selected}
            data-force-state={forceStates?.[item.id]}
            className={TAB}
            onClick={() => onChange(item.id)}
          >
            {index === selected && <motion.span layoutId={`${base}-underline`} aria-hidden="true" className={UNDERLINE} transition={SPRING_BACK} />}
            {item.label}
          </button>
        ))}
      </div>
      {items.map((item, index) => (
        <div key={item.id} role="tabpanel" id={panelId(item.id)} aria-labelledby={tabId(item.id)} hidden={index !== selected} tabIndex={0} className={PANEL}>
          {item.content}
        </div>
      ))}
    </div>
  );
}
