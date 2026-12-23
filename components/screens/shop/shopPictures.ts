"use client";
/**
 * The catalogue's pictures: the model builder's modelShot (the real block models in the game's golden light), made once per id and
 * kept. Loaded only when the shop opens, so the page stays light. Where the browser cannot draw (no WebGL) a picture is null and the
 * card shows its colour block instead.
 */
import { useEffect, useState } from "react";

export interface ShopPicture {
  readonly url: string;
  readonly silhouette: string;
}

const made = new Map<string, Promise<ShopPicture | null>>();

function pictureOf(id: string, size: number): Promise<ShopPicture | null> {
  const key = `${id}|${size}`;
  let promise = made.get(key);
  if (promise === undefined) {
    promise = import("@/components/world/blocky/shared/modelShot.mjs").then((module) => module.modelShot(id, size)).catch(() => null);
    made.set(key, promise);
  }
  return promise;
}

/** The pictures of some ids, filled in one by one as they are drawn. */
export function useShopPictures(ids: readonly string[], size: number): ReadonlyMap<string, ShopPicture> {
  const [pictures, setPictures] = useState<ReadonlyMap<string, ShopPicture>>(new Map());
  const key = ids.join(",");
  useEffect(() => {
    let live = true;
    // One at a time: each picture is a render on the shared canvas.
    void (async () => {
      for (const id of key.split(",")) {
        if (!live || id === "") return;
        const picture = await pictureOf(id, size);
        if (live && picture !== null) setPictures((old) => (old.has(id) ? old : new Map(old).set(id, picture)));
      }
    })();
    return () => {
      live = false;
    };
  }, [key, size]);
  return pictures;
}
