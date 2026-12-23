"use client";
/**
 * Settings: progress as a file. One button saves the progress to a file, one loads a file. Loading asks once
 * before it replaces the progress on this computer; a file that is not a save from this game says so in one
 * sentence and changes nothing (lib/client/saveFile.ts holds the rules).
 */
import { useId, useRef, useState, type ChangeEvent, type ReactElement } from "react";
import styles from "@/components/screens/plain/plain.module.css";
import { SETTINGS_COPY } from "@/app/settings/copy";
import { buildSaveFile, confirmLoad, prepareLoad } from "@/lib/client/saveFile";
import type { PrepareLoad } from "@/lib/client/saveFile";
import { getLiveKit } from "@/lib/ui/run/liveKit";

const COPY = SETTINGS_COPY.file;

type Message = "saved" | "saveFailed" | "refused" | "loaded" | "loadFailed";

export function SaveFileSection(): ReactElement {
  const id = useId();
  const input = useRef<HTMLInputElement | null>(null);
  const [pending, setPending] = useState<Extract<PrepareLoad, { kind: "ask" }> | null>(null);
  const [message, setMessage] = useState<Message | null>(null);

  const save = async (): Promise<void> => {
    const file = await buildSaveFile(getLiveKit().saveStore, new Date());
    if (!file.ok) {
      setMessage("saveFailed");
      return;
    }
    const url = URL.createObjectURL(new Blob([file.value.text], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = file.value.name;
    link.click();
    URL.revokeObjectURL(url);
    setMessage("saved");
  };

  const choose = async (event: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const chosen = event.target.files?.[0];
    event.target.value = "";
    setPending(null);
    if (chosen === undefined) return;
    const asked = await prepareLoad(await chosen.text(), getLiveKit().saveStore);
    if (asked.kind === "refused") {
      setMessage("refused");
      return;
    }
    setMessage(null);
    setPending(asked);
  };

  const load = (): void => {
    if (pending === null) return;
    const done = confirmLoad(getLiveKit().saveStore, pending.preview, pending.extras);
    setPending(null);
    setMessage(done.ok ? "loaded" : "loadFailed");
  };

  return (
    <section aria-labelledby={id} className={styles.group}>
      <h2 id={id} className={styles.h2}>{COPY.title}</h2>
      <p className={styles.note}>{COPY.note}</p>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", paddingTop: 6 }}>
        <button type="button" className={`${styles.btn} ${styles.primary}`} data-save-file="" onClick={() => void save()}>{COPY.save}</button>
        <button type="button" className={`${styles.btn} ${styles.secondary}`} data-load-file="" onClick={() => input.current?.click()}>{COPY.load}</button>
        <input ref={input} type="file" accept=".json,application/json" hidden tabIndex={-1} aria-label={COPY.load} data-load-input="" onChange={(event) => void choose(event)} />
      </div>
      {pending !== null && (
        <div role="alertdialog" aria-label={COPY.askReplace} style={{ display: "flex", flexDirection: "column", gap: 10, paddingTop: 8 }}>
          <p className={styles.note} style={{ color: "var(--ink)" }}>{COPY.askReplace}</p>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <button type="button" className={`${styles.btn} ${styles.primary}`} data-load-confirm="" onClick={load}>{COPY.confirm}</button>
            <button type="button" className={`${styles.btn} ${styles.secondary}`} onClick={() => setPending(null)}>{COPY.cancel}</button>
          </div>
        </div>
      )}
      <p aria-live="polite" className={styles.note}>{message === null ? "" : COPY[message]}</p>
    </section>
  );
}
