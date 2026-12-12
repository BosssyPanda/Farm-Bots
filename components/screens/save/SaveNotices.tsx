"use client";
/**
 * The save's part of the top bar on the screens that read the save (brief-ui-w3d step 4; backend
 * README "What the screens must do with the save store"): a save that would not load (play blocked,
 * start over offered; import comes later), a conflict (reload; nothing is overwritten), a refused
 * write (a warning) and the old-save notice until the player dismisses it. While mounted it also
 * connects the page to its save (connectSave: another tab's write is adopted on a `storage` event, and
 * the stage's suggested island is kept). None of these states happens on the FIXTURE memory store.
 * Structure only, unstyled until the page brief places it; DRAFT copy. Static: no motion.
 */
import { useEffect, useState, type ReactElement } from "react";
import { Button } from "@/components/ui/Button";
import { getFixtureKit } from "@/lib/ui/run/kit";
import { connectSave, useSaveSnapshot } from "@/lib/ui/saveHooks";
import { saveNotices, type SaveNotice } from "@/lib/ui/saveStatus";
import { SAVE_COPY } from "./copy";

export interface SaveNoticesProps {
  /** Reloads the page, the conflict's way out; tests pass their own. */
  readonly reload?: () => void;
}

type CorruptSave = Extract<SaveNotice, { readonly kind: "corrupt" }>;

const reloadPage = (): void => window.location.reload();

function CorruptNotice({ notice }: { readonly notice: CorruptSave }): ReactElement {
  const [failure, setFailure] = useState<string | null>(null);
  const startOver = (): void => {
    const result = getFixtureKit().saveStore.replaceWithFresh();
    setFailure(result.ok ? null : result.error.message);
  };
  return (
    <section role="alert" data-save-notice="corrupt">
      <p>{SAVE_COPY.corrupt}</p>
      <p>{notice.backupKey === null ? SAVE_COPY.backupLost : SAVE_COPY.backupKept}</p>
      {notice.error !== null && <p>{SAVE_COPY.reason(notice.error.message)}</p>}
      <Button size="sm" onClick={startOver}>
        {SAVE_COPY.startOver}
      </Button>
      {failure !== null && <p>{SAVE_COPY.startOverFailed(failure)}</p>}
    </section>
  );
}

function Notice({ notice, reload }: { readonly notice: SaveNotice; readonly reload: () => void }): ReactElement {
  switch (notice.kind) {
    case "corrupt":
      return <CorruptNotice notice={notice} />;
    case "conflict":
      return (
        <section role="alert" data-save-notice="conflict">
          <p>{SAVE_COPY.conflict}</p>
          <Button size="sm" onClick={reload}>
            {SAVE_COPY.reload}
          </Button>
        </section>
      );
    case "write-failed":
      return (
        <p role="alert" data-save-notice="write-failed">
          {SAVE_COPY.writeFailed}
        </p>
      );
    case "old-save":
      return (
        <section role="status" data-save-notice="old-save">
          <p>{SAVE_COPY.oldSave}</p>
          <Button size="sm" onClick={() => getFixtureKit().saveStore.dismissOldSaveNotice()}>
            {SAVE_COPY.dismiss}
          </Button>
        </section>
      );
  }
}

export function SaveNotices({ reload = reloadPage }: SaveNoticesProps): ReactElement | null {
  const snapshot = useSaveSnapshot();
  useEffect(() => connectSave(window), []);
  const notices = snapshot === null ? [] : saveNotices(snapshot);
  if (notices.length === 0) return null;
  return (
    <div data-save-notices="">
      {notices.map((notice) => (
        <Notice key={notice.kind} notice={notice} reload={reload} />
      ))}
    </div>
  );
}
