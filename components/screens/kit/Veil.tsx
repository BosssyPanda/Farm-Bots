"use client";

import { useState, type ReactElement } from "react";
import { cx } from "@/lib/ui/cx";
import styles from "./kit.module.css";

const s = styles;

export interface VeilProps {
  /** The island's name, shown as the title. */
  readonly title: string;
  /** null: the veil is gone (it fades out); otherwise the status line under the bar. */
  readonly veil: { readonly text: string } | null;
  readonly reduce: boolean;
}

/** The loading veil: island title, a moving bar and a status line (index.html `#veil`, ui.js setLoading). */
export function Veil({ title, veil, reduce }: VeilProps): ReactElement {
  const [text, setText] = useState(veil?.text ?? "");
  if (veil !== null && veil.text !== text) setText(veil.text);
  const gone = veil === null;
  return (
    <div className={cx(s.veil, gone && s["is-done"], reduce && s.reduce)} inert={gone} aria-hidden={gone ? true : undefined} data-kit-veil>
      <p className={s["veil-title"]}>{title}</p>
      <div className={s["veil-bar"]} aria-hidden="true"><i /></div>
      <p className={s["veil-text"]} role="status">{text}</p>
    </div>
  );
}
