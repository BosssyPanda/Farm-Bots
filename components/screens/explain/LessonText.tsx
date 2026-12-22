"use client";
/** The blocks of one long text as React elements (no inner HTML): lib/ui/lessonText.ts has the shapes. */
import { Fragment, type ReactElement, type ReactNode } from "react";
import { hang, tokenizeLine, tokenizeSql } from "@/components/screens/kit/highlight";
import type { InlineText, LessonBlock, LessonText as Text } from "@/lib/ui/lessonText";
import styles from "./lesson.module.css";

function plain(text: string): ReactNode {
  return text.split("\n").map((row, index) => (index === 0 ? <Fragment key={index}>{row}</Fragment> : <Fragment key={index}><br />{row}</Fragment>));
}

function inline(text: InlineText): ReactNode {
  return text.map((part, index) => {
    if (typeof part === "string") return <Fragment key={index}>{plain(part)}</Fragment>;
    if ("b" in part) return <b key={index}>{part.b}</b>;
    return <code key={index} className={styles.ic}>{part.c}</code>;
  });
}

function Code({ text, lang }: { readonly text: string; readonly lang: "java" | "sql" | null }): ReactElement {
  return (
    <pre className={lang === null ? `${styles.code} ${styles.out}` : styles.code}>
      <code>
        {text.split("\n").map((line, index) => (
          <span key={index} className={styles.row} style={hang(line)}>
            {lang === null
              ? line
              : (lang === "java" ? tokenizeLine(line) : tokenizeSql(line)).map((token, k) => (token.kind === null ? <Fragment key={k}>{token.text}</Fragment> : <span key={k} className={styles[token.kind]}>{token.text}</span>))}
          </span>
        ))}
      </code>
    </pre>
  );
}

function Block({ block }: { readonly block: LessonBlock }): ReactElement {
  switch (block.k) {
    case "h":
      return <h3 className={styles.h}>{block.text}</h3>;
    case "p":
      return <p className={styles.p}>{inline(block.t)}</p>;
    case "ul":
      return <ul className={styles.list}>{block.items.map((item, index) => <li key={index}>{inline(item)}</li>)}</ul>;
    case "ol":
      return <ol className={styles.list}>{block.items.map((item, index) => <li key={index}>{inline(item)}</li>)}</ol>;
    case "code":
      return <Code text={block.text} lang={block.lang} />;
    case "out":
      return <Code text={block.text} lang={null} />;
    case "table":
      return (
        <div className={styles.tablewrap}>
          <table className={styles.table}>
            <thead>
              <tr>{block.head.map((cell, index) => <th key={index} scope="col">{inline(cell)}</th>)}</tr>
            </thead>
            <tbody>
              {block.rows.map((row, r) => (
                <tr key={r}>{row.map((cell, index) => <td key={index}>{inline(cell)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      );
  }
}

/** The text: headings, paragraphs, lists, code and tables; the "Watch out" part is one yellow slip. */
export function TextBody({ text }: { readonly text: Text }): ReactElement {
  const out: ReactElement[] = [];
  let slip: ReactElement[] | null = null;
  const flush = (): void => {
    if (slip !== null) out.push(<section key={`w${out.length}`} className={styles.watch}>{slip}</section>);
    slip = null;
  };
  text.blocks.forEach((block, index) => {
    if (block.k === "h") {
      flush();
      if (block.watch) slip = [];
    }
    const element = <Block key={index} block={block} />;
    if (slip !== null) slip.push(element);
    else out.push(element);
  });
  flush();
  return <>{out}</>;
}
