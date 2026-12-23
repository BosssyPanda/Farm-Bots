"use client";
/**
 * "How it works" (owner pick, 23 Dec 2026): the second tab on the farm's clipboard. A row of small picture buttons for the 2 first
 * pages and everything that is open; below, the open page: big picture, name, what it pays and how long it grows, its rule in 1 line,
 * its small program in the code font (no copy button: typing is the skill), and 1 plain line for every new word. A crop or machine
 * that has just opened has a small "New" mark until its page was open once.
 */
import { useEffect, useState, type ReactElement } from "react";
import { GUIDE_WORDS, type GuidePage } from "@/lib/ui/farmGuide";
import { codeFontFamily } from "@/lib/ui/fonts";
import s from "./farm.module.css";

/** The page ids that have a 3D picture (every crop and machine; the 2 first pages have none). */
function useShot(id: string, size: number): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    if (id === "field" || id === "soil") return undefined;
    void import("@/components/world/blocky/farm/guideShot.mjs")
      .then((module) => module.guideShot(id, size))
      .then((made) => {
        if (live) setUrl(made);
      })
      .catch(() => undefined); // no 3D graphics: the button keeps its name
    return () => {
      live = false;
    };
  }, [id, size]);
  return url;
}

function Shot({ id, size, className }: { readonly id: string; readonly size: number; readonly className: string }): ReactElement {
  const url = useShot(id, size * 2);
  // eslint-disable-next-line @next/next/no-img-element
  return url === null ? <span className={className} aria-hidden="true" data-shot="none" /> : <img src={url} alt="" width={size} height={size} className={className} />;
}

export interface FarmGuideProps {
  readonly pages: readonly GuidePage[];
  readonly openId: string;
  readonly onOpen: (id: string) => void;
  /** Page ids that opened and whose page was not open yet. */
  readonly fresh: ReadonlySet<string>;
  /** How many crops and machines are still closed. */
  readonly closed: number;
}

export function FarmGuide({ pages, openId, onOpen, fresh, closed }: FarmGuideProps): ReactElement {
  const page = pages.find((entry) => entry.id === openId) ?? pages[0];
  return (
    <div className={s.guide} data-farm-guide>
      <div className={s["guide-row"]} role="tablist" aria-label={GUIDE_WORDS.tab}>
        {pages.map((entry) => (
          <button key={entry.id} type="button" role="tab" aria-selected={entry.id === page?.id} aria-label={entry.name} title={entry.name} className={s["guide-button"]} data-open={entry.id === page?.id ? "true" : undefined} onClick={() => onOpen(entry.id)}>
            {entry.id === "field" || entry.id === "soil" ? <span className={s["guide-glyph"]}>{entry.id === "field" ? "1" : "2"}</span> : <Shot id={entry.id} size={40} className={s["guide-thumb"]} />}
            {fresh.has(entry.id) && <span className={s["guide-new"]}>{GUIDE_WORDS.newMark}</span>}
          </button>
        ))}
      </div>
      {page !== undefined && (
        <article className={s["guide-page"]} aria-label={page.name}>
          <div className={s["guide-head"]}>
            {page.id !== "field" && page.id !== "soil" && <Shot id={page.id} size={96} className={s["guide-big"]} />}
            <div>
              <h3 className={s["guide-name"]}>{page.name}</h3>
              {page.numbers !== null && <p className={s["guide-numbers"]}>{page.numbers}</p>}
            </div>
          </div>
          <p className={s["guide-rule"]}>{page.rule}</p>
          <pre className={s["guide-program"]} style={{ fontFamily: codeFontFamily }} aria-label={GUIDE_WORDS.programLabel}>
            {page.program}
          </pre>
          {page.words.length > 0 && (
            <dl className={s["guide-words"]}>
              {page.words.map((entry) => (
                <div key={entry.word}>
                  <dt style={{ fontFamily: codeFontFamily }}>{entry.word}</dt>
                  <dd>{entry.says}</dd>
                </div>
              ))}
            </dl>
          )}
        </article>
      )}
      {closed > 0 && <p className={s["guide-more"]}>{GUIDE_WORDS.moreOpen(closed)}</p>}
    </div>
  );
}
