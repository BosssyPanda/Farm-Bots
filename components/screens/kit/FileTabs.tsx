"use client";
/**
 * The tabs on Bossy's clipboard: one tab per file, each with its file name, a padlock on the files that cannot be changed. A real
 * tab list: one tab stop (the open tab), Left and Right Arrow move to the neighbour and open it (wrapping), Home and End go to the
 * first and last. The open tab controls the panel that holds the code (`panelId`). Two looks are drawn from the same markup
 * (data-skin): 1 paper index tabs standing up from the sheet's top edge, 2 small wooden tabs on the board's upper edge.
 * The rows wrap when the files do not fit one row (a challenge can have 9).
 */
import { useRef, type KeyboardEvent, type ReactElement } from "react";
import type { FileTab, TabsSkin } from "@/lib/ui/kit/fileTabs";
import { KIT_COPY } from "./copy";
import { LockIcon } from "./icons";
import styles from "./kit.module.css";

const s = styles;

export interface FileTabsProps {
  readonly tabs: readonly FileTab[];
  /** The open tab's file name. */
  readonly active: string;
  readonly onSelect: (name: string) => void;
  /** The id of the element that holds the open file's code. */
  readonly panelId: string;
  /** Ids of the tabs are `${idBase}-${index}`, so the panel can name its tab. */
  readonly idBase: string;
  readonly skin: TabsSkin;
}

/** The id of the tab at `index`. */
export function tabId(idBase: string, index: number): string {
  return `${idBase}-${index}`;
}

export function FileTabs({ tabs, active, onSelect, panelId, idBase, skin }: FileTabsProps): ReactElement {
  const list = useRef<HTMLDivElement>(null);
  const move = (event: KeyboardEvent<HTMLButtonElement>, index: number): void => {
    let to: number;
    if (event.key === "ArrowRight") to = (index + 1) % tabs.length;
    else if (event.key === "ArrowLeft") to = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") to = 0;
    else if (event.key === "End") to = tabs.length - 1;
    else return;
    event.preventDefault();
    const tab = tabs[to];
    if (tab === undefined) return;
    onSelect(tab.name);
    list.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[to]?.focus();
  };
  return (
    <div ref={list} className={s["file-tabs"]} role="tablist" aria-label={KIT_COPY.filesLabel} data-skin={skin} data-kit-part="fileTabs">
      {tabs.map((tab, index) => {
        const open = tab.name === active;
        return (
          <button
            key={tab.name}
            type="button"
            role="tab"
            id={tabId(idBase, index)}
            className={s["file-tab"]}
            aria-selected={open}
            aria-controls={panelId}
            aria-label={tab.readOnly ? `${tab.name}, ${KIT_COPY.readOnly}` : tab.name}
            tabIndex={open ? 0 : -1}
            data-readonly={tab.readOnly ? "true" : undefined}
            onClick={() => onSelect(tab.name)}
            onKeyDown={(event) => move(event, index)}
          >
            {tab.readOnly && <LockIcon />}
            <span className={s["file-tab-name"]}>{tab.name}</span>
          </button>
        );
      })}
    </div>
  );
}
