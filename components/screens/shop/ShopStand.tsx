"use client";
/** The real 3D Bossy on his wooden base (shopStage.mjs), drawn on a transparent canvas over the living island. Loaded when the shop opens. */
import { useEffect, useRef, type ReactElement } from "react";
import { useMotionPolicy } from "@/lib/ui/motionPolicy";
import type { ShopStage } from "./shopStage.mjs";
import styles from "./shop.module.css";

export interface ShopStandProps {
  readonly skin: string | null;
  readonly decoration: string | null;
  /** Bumped to make Bossy hop. */
  readonly hopKey: number;
  readonly hidden: boolean;
}

export function ShopStand({ skin, decoration, hopKey, hidden }: ShopStandProps): ReactElement {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<ShopStage | null>(null);
  const wanted = useRef({ skin, decoration });
  const reduced = useMotionPolicy() === "reduce";
  useEffect(() => {
    wanted.current = { skin, decoration };
  });
  useEffect(() => {
    const element = canvas.current;
    if (element === null) return undefined;
    let gone = false;
    let made: ShopStage | null = null;
    void import("./shopStage.mjs")
      .then((module) => module.createShopStage(element, { reduced }))
      .then((created) => {
        if (gone) {
          created.dispose();
          return;
        }
        made = created;
        stage.current = created;
        created.setSkin(wanted.current.skin);
        created.setDecoration(wanted.current.decoration);
      })
      .catch(() => undefined);
    return () => {
      gone = true;
      stage.current = null;
      made?.dispose();
    };
  }, [reduced]);
  useEffect(() => {
    stage.current?.setSkin(skin);
    stage.current?.setDecoration(decoration);
  }, [skin, decoration]);
  useEffect(() => {
    if (hopKey > 0) stage.current?.hop();
  }, [hopKey]);
  return <canvas ref={canvas} className={styles.stand3d} data-hidden={hidden ? "true" : undefined} aria-hidden="true" data-kit-part="shopStand" />;
}
