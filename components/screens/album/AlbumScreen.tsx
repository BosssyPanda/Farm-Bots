"use client";
/**
 * The album "Collections" (the owner's pick of 23 Dec 2026, "Shelf in the barn"): the inside of Home Farm's barn with a tall rack, 1 page
 * on each board (crops, machines, skins, decorations, badges). Found things stand as their real models, the others as dark shapes; the
 * camera stands close to 1 page and glides to the next (the wooden tabs, the arrow keys, the wheel). A full page opens its gift in a
 * glass box. Everything over the picture is DOM: the signs, the tabs, a wooden tag under each thing, the paper of the thing pointed at,
 * and a list of every thing for screen readers (with no 3D it is the whole page).
 */
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from "react";
import type { AlbumLayoutOut, AlbumScene, ShelfInput } from "@/components/world/album/albumScene";
import { acquireWorldAudio, type WorldAudio } from "@/lib/audio/worldAudio";
import { tabCount, type AlbumItem, type AlbumShelf } from "@/lib/ui/album";
import { cx } from "@/lib/ui/cx";
import { kitFontVariable } from "@/lib/ui/kitFont";
import { useMotionPolicy } from "@/lib/ui/motionPolicy";
import { ALBUM_COPY, dayWords } from "./copy";
import styles from "./album.module.css";

export interface AlbumScreenProps {
  readonly shelves: readonly AlbumShelf[];
  /** The save is read: until then nothing claims a find. */
  readonly ready: boolean;
  readonly initialPage?: number;
  /** A full page's gift opens (the save records it); called once per page. */
  readonly onGiftOpen?: (page: AlbumShelf["page"]) => void;
  readonly mapHref?: string;
  /** Another way to load the scene (the picture tool). */
  readonly loadScene?: () => Promise<typeof import("@/components/world/album/albumScene")>;
}

const inputOf = (shelf: AlbumShelf): ShelfInput => ({
  page: shelf.page,
  ids: shelf.items.map((entry) => entry.id),
  found: shelf.items.map((entry) => entry.found),
  full: shelf.full,
  giftId: shelf.gift.id,
  giftOpened: shelf.gift.opened,
});

function tagWords(entry: AlbumItem): { readonly name: string; readonly line: string } {
  if (entry.found) return { name: entry.name, line: entry.at === null ? ALBUM_COPY.found : ALBUM_COPY.foundOn(dayWords(entry.at)) };
  return { name: entry.named ? entry.name : "?", line: "" };
}

function ItemList({ shelves, hidden }: { readonly shelves: readonly AlbumShelf[]; readonly hidden: boolean }): ReactElement {
  return (
    <div className={styles.list} data-hidden={hidden ? "true" : undefined} data-album-list>
      {!hidden && (
        <p style={{ textAlign: "center", margin: "0 0 16px" }}>
          <Link href="/map" style={{ color: "#fff4dd" }}>
            {ALBUM_COPY.map}
          </Link>
        </p>
      )}
      {shelves.map((shelf) => (
        <section key={shelf.page} className={styles.listPage} aria-label={shelf.title}>
          <h2>
            {shelf.title}, {tabCount(shelf)}
          </h2>
          <ul>
            {shelf.items.map((entry) => (
              <li key={entry.id}>
                {entry.found || entry.named ? entry.name : "?"}
                {entry.found ? `, ${ALBUM_COPY.found}` : `, ${entry.opens === "" ? ALBUM_COPY.notFound : entry.opens}`}
              </li>
            ))}
          </ul>
          <p>{ALBUM_COPY.gift(shelf.gift.name)}</p>
        </section>
      ))}
    </div>
  );
}

export function AlbumScreen({ shelves, ready, initialPage = 0, onGiftOpen, mapHref = "/map", loadScene }: AlbumScreenProps): ReactElement {
  const reduced = useMotionPolicy() === "reduce";
  const [page, setPage] = useState(initialPage);
  const [layout, setLayout] = useState<AlbumLayoutOut | null>(null);
  const [failed, setFailed] = useState(false);
  const [grown, setGrown] = useState(false);
  const [fading, setFading] = useState(false);
  const [hot, setHot] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<AlbumScene | null>(null);
  const audioRef = useRef<WorldAudio | null>(null);
  const opened = useRef(new Set<string>());
  const inputs = useMemo(() => shelves.map(inputOf), [shelves]);
  const first = useRef({ inputs, page: initialPage, reduced });
  const shelf = shelves[page];
  const total = shelves.reduce((sum, entry) => sum + entry.items.length, 0);
  const found = shelves.reduce((sum, entry) => sum + entry.found, 0);

  const goTo = useCallback(
    (to: number) => {
      const target = Math.max(0, Math.min(shelves.length - 1, to));
      setPage((now) => {
        if (now === target) return now;
        setHot(null);
        if (reduced) {
          setFading(true);
          window.setTimeout(() => setFading(false), 160);
        }
        return target;
      });
    },
    [shelves.length, reduced],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas === null) return undefined;
    let cancelled = false;
    let mounted: AlbumScene | null = null;
    audioRef.current = acquireWorldAudio({ armed: true });
    const load = loadScene ?? (() => import("@/components/world/album/albumScene"));
    void load()
      .then((module) => {
        if (cancelled) return;
        try {
          mounted = module.mountAlbumScene({ canvas, shelves: first.current.inputs, page: first.current.page, reduced: first.current.reduced, onLayout: setLayout, onFailed: () => setFailed(true) });
          sceneRef.current = mounted;
          if (process.env.NODE_ENV !== "production") (window as unknown as { __albumScene?: AlbumScene }).__albumScene = mounted;
          setGrown(true);
        } catch {
          setFailed(true);
        }
      })
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
      mounted?.dispose();
      sceneRef.current = null;
      audioRef.current?.release();
      audioRef.current = null;
    };
    // The scene is made once; later changes reach it through the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    sceneRef.current?.setShelves(inputs);
  }, [inputs]);
  useEffect(() => {
    sceneRef.current?.goTo(page);
  }, [page]);
  useEffect(() => {
    sceneRef.current?.highlight(page, hot);
  }, [page, hot]);

  // a full page opens its gift the first time the player stands at it (once: the save keeps it)
  useEffect(() => {
    if (!ready || !grown || layout === null || layout.page !== page || shelf === undefined) return;
    if (!shelf.full || shelf.gift.opened || opened.current.has(shelf.page)) return;
    opened.current.add(shelf.page);
    sceneRef.current?.openGift(page);
    audioRef.current?.play("fanfare");
    onGiftOpen?.(shelf.page);
  }, [ready, grown, layout, page, shelf, onGiftOpen]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      if (event.key === "ArrowUp" || event.key === "ArrowLeft") goTo(page + 1);
      else if (event.key === "ArrowDown" || event.key === "ArrowRight") goTo(page - 1);
      else if (/^[1-5]$/.test(event.key)) goTo(Number(event.key) - 1);
      else return;
      event.preventDefault();
    };
    let lastWheel = 0;
    const onWheel = (event: WheelEvent): void => {
      const now = performance.now();
      if (Math.abs(event.deltaY) < 8 || now - lastWheel < 700) return;
      lastWheel = now;
      goTo(page + (event.deltaY > 0 ? -1 : 1));
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("wheel", onWheel, { passive: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("wheel", onWheel);
    };
  }, [page, goTo]);

  const shown = shelf !== undefined && hot !== null ? shelf.items.find((entry) => entry.id === hot) : undefined;
  const hotPoint = layout !== null && layout.page === page && hot !== null ? layout.points.find((point) => point.id === hot) : undefined;
  const giftFull = shelf?.full === true;

  return (
    <div className={cx(kitFontVariable, styles.root)} data-album data-ready={ready ? "true" : undefined}>
      <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" data-album-canvas />
      <div className={styles.fade} data-on={fading ? "true" : undefined} />
      {!failed && !grown && (
        <p className={styles.growing} role="status">
          {ALBUM_COPY.growing}
        </p>
      )}
      <h1 className="sr-only">{ALBUM_COPY.title}</h1>
      <ItemList shelves={shelves} hidden={!failed} />
      {!failed && (
        <div className={styles.layer} data-album-layer>
          <div className={styles.top}>
            <div className={styles.title}>
              <h2 aria-hidden="true">{ALBUM_COPY.title}</h2>
              <p>{ready ? ALBUM_COPY.total(found, total) : `${total}`}</p>
            </div>
            <Link href={mapHref} className={styles.back}>
              ◂ {ALBUM_COPY.map}
            </Link>
          </div>
          <ul className={styles.tabs} aria-label={ALBUM_COPY.tabs}>
            {[...shelves].reverse().map((entry) => {
              const index = shelves.indexOf(entry);
              return (
                <li key={entry.page}>
                  <button type="button" className={styles.tab} aria-current={index === page ? "true" : undefined} onClick={() => goTo(index)}>
                    {entry.title}
                    <small>{ready ? tabCount(entry) : ""}</small>
                  </button>
                </li>
              );
            })}
          </ul>
          {shelf && layout !== null && layout.page === page && (
            <div className={styles.tags} data-album-tags={shelf.page}>
              {shelf.items.map((entry) => {
                const point = layout.points.find((p) => p.id === entry.id);
                if (point === undefined) return null;
                const words = tagWords(entry);
                return (
                  <button
                    key={entry.id}
                    type="button"
                    className={styles.tag}
                    data-found={entry.found ? "true" : "false"}
                    data-hot={hot === entry.id ? "true" : undefined}
                    style={{ left: point.x, top: point.y, width: Math.max(62, Math.min(150, point.width)) }}
                    onPointerEnter={() => setHot(entry.id)}
                    onPointerLeave={() => setHot((now) => (now === entry.id ? null : now))}
                    onFocus={() => setHot(entry.id)}
                    onBlur={() => setHot((now) => (now === entry.id ? null : now))}
                  >
                    {words.name}
                    {/* The tag's own words are its spoken name: "Wheat, Found on 24 December"; "?, Not found yet". */}
                    <span className={styles.spoken}>{`, ${entry.found ? "" : ALBUM_COPY.notFound}`}</span>
                    {words.line !== "" && <span>{words.line}</span>}
                  </button>
                );
              })}
              {shown && hotPoint && (
                <div className={styles.paper} style={{ left: Math.max(200, Math.min(layout.width - 240, hotPoint.x - 115)), top: Math.max(90, hotPoint.y - 150) }}>
                  <h3>{shown.found || shown.named ? shown.name : "?"}</h3>
                  <p>{shown.found ? (shown.at === null ? ALBUM_COPY.found : ALBUM_COPY.foundOn(dayWords(shown.at))) : shown.opens === "" ? ALBUM_COPY.notFound : shown.opens}</p>
                </div>
              )}
              <div className={styles.giftNote} style={{ left: layout.gift.x, top: layout.gift.y - 58 }}>
                {giftFull ? (
                  <>
                    {ALBUM_COPY.giftReady(shelf.gift.name)}
                    <Link className={styles.putOn} href={`/shop?place=${shelf.gift.id}`}>
                      {ALBUM_COPY.putOnFarm}
                    </Link>
                  </>
                ) : (
                  ALBUM_COPY.gift(shelf.gift.name)
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
