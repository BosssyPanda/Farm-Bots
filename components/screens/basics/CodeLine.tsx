import type { ReactElement } from "react";
import { tokenizeLine } from "../kit/highlight";
import styles from "./basics.module.css";

const KIND_CLASS = { k: styles.k, t: styles.t, m: styles.m, n: styles.n, c: styles.c } as const;

/** The size, in design px, that keeps a long line inside the strip (a character is 0.6 of the size wide). */
function fitSize(code: string, strip: number): number {
  return Math.min(25, Math.max(15, strip / (0.6 * code.length)));
}

/** One line of Java on the cream strip, coloured like the game's code (the kit's highlighter). `fit` shrinks a long line to the strip's width in design px. */
export function CodeLine({ code, fit }: { readonly code: string; readonly fit?: number }): ReactElement {
  return (
    <div className={styles.codeStrip}>
      <code className={styles.code} style={fit === undefined ? undefined : { fontSize: `${fitSize(code, fit) / 10}em` }}>
        {tokenizeLine(code).map((token, index) => (
          <span key={index} className={token.kind === null ? undefined : KIND_CLASS[token.kind]}>
            {token.text}
          </span>
        ))}
      </code>
    </div>
  );
}
