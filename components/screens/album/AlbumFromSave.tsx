"use client";
/** The album over the player's save: the shelves are pure selectors (lib/ui/album.ts); a full page's gift is recorded through the save store. */
import { useCallback, useMemo, type ReactElement } from "react";
import { albumShelves, openGift, type AlbumPage } from "@/lib/ui/album";
import { useRunKitGetter } from "@/lib/ui/run/runKitContext";
import { useSaveProgress, useSaveSnapshot } from "@/lib/ui/saveHooks";
import { AlbumScreen } from "./AlbumScreen";

export function AlbumFromSave(): ReactElement {
  const progress = useSaveProgress();
  const getKit = useRunKitGetter();
  const ready = useSaveSnapshot() !== null && progress !== null;
  const save = progress?.save ?? null;
  const shelves = useMemo(() => albumShelves(save), [save]);
  const onGiftOpen = useCallback(
    (page: AlbumPage) => {
      getKit().saveStore.update((current) => openGift(current, page, albumShelves(current), Date.now()));
    },
    [getKit],
  );
  return <AlbumScreen shelves={shelves} ready={ready} onGiftOpen={onGiftOpen} />;
}
