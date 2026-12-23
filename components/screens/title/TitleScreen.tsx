"use client";
/**
 * The title screen: the founder-picked "Golden evening" (22 Dec 2026). Paint order: the page shows a still picture of the
 * scene and the 3 planks at once; after the page can be used the live 3D scene (components/world/title/titleScene.ts, its own
 * chunk, nothing here imports it statically) loads and fades in over the picture at the same camera. Play flies the camera
 * into the farm (at most 1.2 s) and then opens the same address as before; a second click or Enter goes at once. Under
 * reduced motion only the picture shows and Play goes straight away. The buttons go where they always went: Basics to the
 * tutorial from step 1, Play to the tutorial the first time (else the map), Settings to the settings.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type MouseEvent, type ReactElement } from "react";
import { playPressClick } from "@/components/ui/usePressable";
import type { TitleScene } from "@/components/world/title/titleScene";
import { useMotionPolicy } from "@/lib/ui/motionPolicy";
import { BASICS_LABEL } from "@/lib/ui/basics/size";
import { RESTART_HREF } from "@/lib/ui/basics/progress";
import { restartBasics } from "../basics/BasicsLink";
import { loadBasicsStage } from "../basics/loadStage";
import { usePlayHref } from "../basics/PlayLink";
import { useTitleHold } from "@/lib/stores/titleHold";
import { TitleLine } from "./TitleLine";
import { DROP_GIVE_UP_MS, dropWanted, hasDropped, markDropped } from "./titleDrop";
import { cx } from "@/lib/ui/cx";
import { kitFontVariable } from "@/lib/ui/kitFont";
import styles from "./title.module.css";

/** The 3 sizes of the still picture; the browser takes the one that fits the window (made from the live scene itself). */
const STILLS = Object.freeze([
  { src: "/title/title-1920x1080.webp", media: "(min-width: 1700px)" },
  { src: "/title/title-1440x900.webp", media: "(min-width: 1200px)" },
]);
/** The same 3 pictures without the name (same camera and light, the first frame of the fall): the first picture when the letters fall. Wide windows only. */
const BARE_STILLS = Object.freeze([
  { src: "/title/title-bare-1920x1080.webp", media: "(min-width: 1700px)" },
  { src: "/title/title-bare-1440x900.webp", media: "(min-width: 1200px)" },
  { src: "/title/title-bare-1024x768.webp", media: "(min-width: 1024px)" },
]);
/** A 1 x 1 picture: under 1024 px the bare picture is never shown, so it must not load there. */
const BLANK = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";
const STILL_DEFAULT = Object.freeze({ src: "/title/title-1024x768.webp", width: 1024, height: 768 });
/** The flight takes 1.1 s; if frames stall, the address still opens by 1.2 s. */
const FLIGHT_LIMIT_MS = 1200;

export interface TitleScreenProps {
  readonly play: string;
  readonly settings: string;
}

function PlayArrow(): ReactElement {
  return (
    <svg className={styles.arrow} viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
      <path d="M7 5l12 7-12 7z" fill="currentColor" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
    </svg>
  );
}

function rethrow(error: unknown): void {
  queueMicrotask(() => {
    throw error instanceof Error ? error : new Error(String(error));
  });
}

/** The tutorial starts to load this long after the title is up: the title's own 3D goes first. */
const BASICS_PRELOAD_MS = 2500;

export function TitleScreen({ play, settings }: TitleScreenProps): ReactElement {
  const policy = useMotionPolicy();
  const router = useRouter();
  const playHref = usePlayHref();
  const stillRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<TitleScene | null>(null);
  const hrefRef = useRef(playHref);
  const opened = useRef(false);
  const [live, setLive] = useState(false);
  const [leaving, setLeaving] = useState(false);
  // "auto": the picture without the name shows on wide windows with full motion and the letters fall; "off": the name just stands there.
  const [mode, setMode] = useState<"auto" | "off">(() => (hasDropped() ? "off" : "auto"));
  const late = useRef(false);
  const dropMode = mode === "off" || policy === "reduce" ? "off" : "auto";

  useEffect(() => {
    hrefRef.current = playHref;
  }, [playHref]);

  // A new player goes to the tutorial: its page and its 3D load while they still look at the title, so it does not open on an empty room.
  useEffect(() => {
    if (!playHref.startsWith("/basics")) return undefined;
    const timer = window.setTimeout(() => {
      router.prefetch(playHref);
      void loadBasicsStage().catch(() => undefined); // the tutorial loads it itself and says so when it cannot
    }, BASICS_PRELOAD_MS);
    return () => window.clearTimeout(timer);
  }, [playHref, router]);

  const open = useCallback((): void => {
    if (opened.current) return;
    opened.current = true;
    // The flight's last picture stays over the next page until the world's first frame (a copy taken now, before the title is freed).
    const href = hrefRef.current;
    if (href === "/map" || href.startsWith("/map?") || href.startsWith("/island/") || href.startsWith("/basics")) {
      try {
        useTitleHold.getState().hold(sceneRef.current?.snapshot() ?? null);
      } catch {
        useTitleHold.getState().hold(null);
      }
    }
    router.push(href);
  }, [router]);

  useEffect(() => {
    if (policy === "reduce") return undefined;
    let cancelled = false;
    let mounted: TitleScene | null = null;
    let idle = 0;
    // The 3D has not started after 4 s: the picture with the name stays, no fall.
    const giveUp = window.setTimeout(() => {
      if (sceneRef.current !== null) return;
      late.current = true;
      setMode("off");
    }, DROP_GIVE_UP_MS);
    const run = async (): Promise<void> => {
      const canvas = canvasRef.current;
      const still = stillRef.current;
      if (canvas === null || still === null) return;
      // The picture comes first: wait until it is decoded, so the live scene never fades in over a blank page.
      await still.decode().catch(() => undefined);
      const { mountTitleScene } = await import("@/components/world/title/titleScene");
      if (cancelled) return;
      const drop = dropWanted({ policy, width: window.innerWidth, late: late.current });
      if (drop) markDropped();
      const scene = await mountTitleScene({
        canvas,
        drop,
        stillAspect: () => (still.naturalHeight > 0 ? still.naturalWidth / still.naturalHeight : Number.NaN),
        onFlightEnd: open,
        onFailed: () => {
          setLive(false);
          setMode("off");
        },
      });
      if (cancelled) {
        scene.dispose();
        return;
      }
      mounted = scene;
      sceneRef.current = scene;
      setLive(true);
    };
    const begin = (): void => {
      const go = (): void => void run().catch(rethrow);
      if (typeof window.requestIdleCallback === "function") idle = window.requestIdleCallback(go, { timeout: 1500 });
      else idle = window.setTimeout(go, 250);
    };
    if (document.readyState === "complete") begin();
    else window.addEventListener("load", begin, { once: true });
    return () => {
      cancelled = true;
      window.clearTimeout(giveUp);
      window.removeEventListener("load", begin);
      if (typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idle);
      window.clearTimeout(idle);
      sceneRef.current = null;
      mounted?.dispose();
      setLive(false);
    };
  }, [policy, open]);

  const onPlay = (event: MouseEvent<HTMLAnchorElement>): void => {
    playPressClick();
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const scene = sceneRef.current;
    if (scene === null || policy === "reduce") return; // the link opens on its own
    event.preventDefault();
    if (scene.flying) {
      open(); // a second click or Enter goes at once
      return;
    }
    scene.fly();
    setLeaving(true);
    window.setTimeout(open, FLIGHT_LIMIT_MS);
  };

  const onBasics = (): void => {
    playPressClick();
    restartBasics();
  };

  return (
    <>
      <div className={styles.stage} aria-hidden="true" data-drop={dropMode}>
        <picture className={styles.bare}>
          {BARE_STILLS.map((still) => (
            <source key={still.src} media={still.media} srcSet={still.src} />
          ))}
          <img className={styles.still} src={BLANK} alt="" width={1} height={1} decoding="async" />
        </picture>
        <picture className={styles.named}>
          {STILLS.map((still) => (
            <source key={still.src} media={still.media} srcSet={still.src} />
          ))}
          {/* A plain img inside picture: next/image cannot pick a source by window width. */}
          <img ref={stillRef} className={styles.still} src={STILL_DEFAULT.src} width={STILL_DEFAULT.width} height={STILL_DEFAULT.height} alt="" fetchPriority="high" decoding="async" />
        </picture>
        {policy === "reduce" ? null : <canvas ref={canvasRef} className={styles.canvas} data-live={live} />}
      </div>
      <div className={cx(kitFontVariable, styles.planks)} data-leaving={leaving}>
        <TitleLine />
        <div className={cx(styles.slot, styles.sideSlot)}>
          <Link href={RESTART_HREF} className={cx(styles.plank, styles.side)} onClick={onBasics}>
            {BASICS_LABEL}
          </Link>
        </div>
        <div className={styles.slot}>
          <Link href={playHref} className={styles.plank} onClick={onPlay}>
            <PlayArrow />
            <span>{play}</span>
          </Link>
        </div>
        <div className={cx(styles.slot, styles.sideSlot)}>
          <Link href="/settings" className={cx(styles.plank, styles.side)} onClick={playPressClick}>
            {settings}
          </Link>
        </div>
      </div>
    </>
  );
}
