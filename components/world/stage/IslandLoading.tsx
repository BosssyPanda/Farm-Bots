"use client";

import { useEffect, useRef, useSyncExternalStore, type ReactElement } from "react";
import { createPortal } from "react-dom";
import { getIsland, type IslandId } from "@/components/world/islands/registry";
import { backdropColours } from "./islandBackdrop";
import { NAIL, NAILS, nameStyle, POST, SIGN } from "./bootStyle";
import { fallOf, loadingActive, loadingUnavailable, loadingVersion, readLoading, setLoadingPieces, subscribeLoading } from "./loadingHub";

/**
 * The island's loading page (order loading-v2, owner pick "The island builds itself"): that island's sky with slow blocky clouds,
 * the whole island coming together out of falling pieces (from the rock up to the tree tops), Bossy standing on the highest piece
 * that has landed, and the sign with the island's name at the bottom left. Plain 2D canvas; it never waits for three.js.
 * The pictures are made from the real 3D by scripts/loading/shoot.mjs (public/loading/<island>/). Inline styles only: no CSS module
 * may be reached from the root layout (tests/ui/stageMount.test.ts).
 */
interface Meta {
  readonly width: number;
  readonly height: number;
  readonly groups: number;
  readonly bossyBox: readonly [number, number, number, number];
  readonly bossyFeet: readonly [number, number];
  readonly sky: readonly [string, string, string];
  readonly bossyBig: { readonly width: number; readonly height: number; readonly zoom: number };
}
interface Piece {
  readonly canvas: HTMLCanvasElement;
  readonly x: number;
  readonly y: number;
}
interface Assets {
  readonly meta: Meta;
  readonly pieces: ReadonlyArray<Piece>;
  readonly bossy: HTMLImageElement;
  /** Bossy 3.5 times as big, for the stand on the island. */
  readonly bossyBig: HTMLImageElement;
  /** The sky's own cloud blocks, at the picture's size. */
  readonly clouds: HTMLImageElement;
}

const loadImage = (url: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`loading picture missing: ${url}`));
    image.src = url;
  });

function pixelsOf(image: HTMLImageElement, width: number, height: number): ImageData {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (ctx === null) throw new Error("no 2d context");
  ctx.drawImage(image, 0, 0, width, height);
  return ctx.getImageData(0, 0, width, height);
}

/** One canvas per group of blocks: the island's pixels that belong to the group (the picture of "which block is this pixel"), cut to the group's box. */
export function cutPieces(beauty: ImageData, ids: ImageData, groups: number): Piece[] {
  const { width, height } = beauty;
  const gid = new Uint8Array(width * height);
  for (let p = 0; p < gid.length; p += 1) gid[p] = Math.min(groups, ids.data[p * 4] ?? 0);
  // Edge pixels the ids picture left out (it has no smoothing) go to a neighbour's group.
  for (let pass = 0; pass < 2; pass += 1) {
    const next = gid.slice();
    for (let y = 1; y < height - 1; y += 1) {
      for (let x = 1; x < width - 1; x += 1) {
        const p = y * width + x;
        if ((gid[p] ?? 0) !== 0 || (beauty.data[p * 4 + 3] ?? 0) < 8) continue;
        next[p] = gid[p - 1] || gid[p + 1] || gid[p - width] || gid[p + width] || 0;
      }
    }
    gid.set(next);
  }
  const box = Array.from({ length: groups + 1 }, () => ({ x0: width, y0: height, x1: -1, y1: -1 }));
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const g = gid[y * width + x] ?? 0;
      if (g === 0 || (beauty.data[(y * width + x) * 4 + 3] ?? 0) === 0) continue;
      const b = box[g];
      if (b === undefined) continue;
      if (x < b.x0) b.x0 = x;
      if (y < b.y0) b.y0 = y;
      if (x > b.x1) b.x1 = x;
      if (y > b.y1) b.y1 = y;
    }
  }
  const pieces: Piece[] = [];
  for (let g = 1; g <= groups; g += 1) {
    const b = box[g];
    if (b === undefined || b.x1 < b.x0) continue;
    const w = b.x1 - b.x0 + 1;
    const h = b.y1 - b.y0 + 1;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (ctx === null) continue;
    const out = ctx.createImageData(w, h);
    for (let y = b.y0; y <= b.y1; y += 1) {
      for (let x = b.x0; x <= b.x1; x += 1) {
        const p = y * width + x;
        if (gid[p] !== g) continue;
        const to = ((y - b.y0) * w + (x - b.x0)) * 4;
        out.data[to] = beauty.data[p * 4] ?? 0;
        out.data[to + 1] = beauty.data[p * 4 + 1] ?? 0;
        out.data[to + 2] = beauty.data[p * 4 + 2] ?? 0;
        out.data[to + 3] = beauty.data[p * 4 + 3] ?? 0;
      }
    }
    ctx.putImageData(out, 0, 0);
    pieces.push({ canvas, x: b.x0, y: b.y0 });
  }
  return pieces;
}

async function loadAssets(islandId: string): Promise<Assets> {
  const base = `/loading/${islandId}`;
  const [meta, island, ids, bossy, bossyBig, clouds] = await Promise.all([
    fetch(`${base}/meta.json`).then((r) => r.json() as Promise<Meta>),
    loadImage(`${base}/island.webp`),
    loadImage(`${base}/ids.png`),
    loadImage(`${base}/bossy.webp`),
    loadImage(`${base}/bossy-big.webp`),
    loadImage(`${base}/clouds.webp`),
  ]);
  const pieces = cutPieces(pixelsOf(island, meta.width, meta.height), pixelsOf(ids, meta.width, meta.height), meta.groups);
  return { meta, pieces, bossy, bossyBig, clouds };
}

const outCubic = (p: number): number => 1 - (1 - p) ** 3;

/** How much bigger than on the island Bossy stands while he rides the landing pieces (about a quarter of the window's height). */
const BOSSY_BIG = 3.2;

const KIT_AWAY = "[data-kit-root]{opacity:0}";

export function IslandLoading({ islandId }: { readonly islandId: IslandId }): ReactElement {
  const version = useSyncExternalStore(subscribeLoading, loadingVersion, loadingVersion);
  const view = readLoading();
  const wrapper = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const bossyCanvas = useRef<HTMLCanvasElement>(null);
  const assets = useRef<Assets | null>(null);
  const standing = useRef<number | null>(null);
  const visible = view.visible;
  const moves = view.moves;

  useEffect(() => {
    let live = true;
    loadAssets(islandId).then(
      (loaded) => {
        if (!live) return;
        assets.current = loaded;
        setLoadingPieces(loaded.pieces.length);
      },
      () => {
        // No pictures for this island: no loading page (the island simply appears), never a made-up one.
        if (live) loadingUnavailable();
      },
    );
    return () => {
      live = false;
    };
  }, [islandId]);

  // The page's own first moment (IslandBoot, in the HTML) goes once this page has taken over, or when none is coming.
  useEffect(() => {
    // (A plan is only there once the stage has begun; before that the idle view must not count as "the island is there".)
    if (visible || (view.islandThere && loadingActive())) document.getElementById("island-boot")?.remove();
  }, [visible, view.islandThere]);

  useEffect(() => {
    if (!visible) return undefined;
    let raf = 0;
    let last = performance.now();
    const [top, middle, bottom] = assets.current?.meta.sky ?? backdropColours(islandId);
    const frame = (now: number): void => {
      const el = canvas.current;
      const bel = bossyCanvas.current;
      const ctx = el?.getContext("2d");
      const bctx = bel?.getContext("2d");
      const current = readLoading();
      if (el && bel && ctx && bctx) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const cw = Math.round(window.innerWidth * dpr);
        const ch = Math.round(window.innerHeight * dpr);
        for (const c of [el, bel]) {
          if (c.width !== cw || c.height !== ch) {
            c.width = cw;
            c.height = ch;
          }
        }
        const dt = Math.min((now - last) / 1000, 0.1);
        last = now;
        const sky = ctx.createLinearGradient(0, 0, 0, ch);
        sky.addColorStop(0, top);
        sky.addColorStop(0.5, middle);
        sky.addColorStop(1, bottom);
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, cw, ch);
        bctx.clearRect(0, 0, cw, ch);
        const a = assets.current;
        const scale = ch / (a?.meta.height ?? 960);
        const dx = (cw - (a?.meta.width ?? 1536) * scale) / 2;
        const t = now / 1000;
        if (a !== null) {
          // The sky's own cloud blocks, drifting slowly.
          const drift = current.moves ? Math.sin(t * 0.12) * 30 : 0;
          ctx.drawImage(a.clouds, dx + drift * scale, 0, a.meta.width * scale, a.meta.height * scale);
          let highest: number | null = null;
          let nearHighest: number | null = null;
          const [bx, by, bw, bh] = a.meta.bossyBox;
          const feetX = bx + bw / 2;
          const feetY = by + bh;
          const bigW = (a.bossyBig.naturalWidth / a.meta.bossyBig.zoom) * BOSSY_BIG;
          const bigH = (a.bossyBig.naturalHeight / a.meta.bossyBig.zoom) * BOSSY_BIG;
          a.pieces.forEach((piece, index) => {
            const p = fallOf(index);
            if (p <= 0) return;
            const eased = outCubic(p);
            const drop = (1 - eased) * 0.55 * a.meta.height;
            if (p >= 1) {
              highest = highest === null ? piece.y : Math.min(highest, piece.y);
              if (piece.x < feetX + bigW / 2 && piece.x + piece.canvas.width > feetX - bigW / 2) nearHighest = nearHighest === null ? piece.y : Math.min(nearHighest, piece.y);
            }
            ctx.globalAlpha = Math.min(1, p * 3);
            ctx.drawImage(piece.canvas, dx + piece.x * scale, (piece.y - drop) * scale, piece.canvas.width * scale, piece.canvas.height * scale);
          });
          ctx.globalAlpha = 1;
          // Bossy stands on the highest piece that has landed under him (else the highest anywhere, else low in the sky), large; when the island
          // is drawn he hops off and flies, small, to his own place on the field while the picture fades.
          const standY = Math.min(a.meta.height * 0.9, (nearHighest ?? highest) ?? a.meta.height * 0.85);
          const rise = standing.current === null || !current.moves ? standY : standing.current + (standY - standing.current) * (1 - Math.exp(-dt * 6));
          standing.current = rise;
          const hop = Math.min(1, Math.max(0, current.fade));
          const ease = hop * hop * (3 - 2 * hop);
          const size = BOSSY_BIG + (1 - BOSSY_BIG) * ease;
          const bob = current.moves ? Math.sin(t * 2.2) * 4 * (1 - hop) : 0;
          const arc = Math.sin(Math.PI * ease) * 70;
          const fy = rise + (feetY - rise) * ease - arc + bob;
          const w = (a.bossyBig.naturalWidth / a.meta.bossyBig.zoom) * size;
          const h = (a.bossyBig.naturalHeight / a.meta.bossyBig.zoom) * size;
          bctx.globalAlpha = 1 - Math.min(1, Math.max(0, (hop - 0.7) / 0.3));
          bctx.drawImage(a.bossyBig, dx + (feetX - w / 2) * scale, (fy - h) * scale, w * scale, h * scale);
          bctx.globalAlpha = 1;
          void bigH;
        }
      }
      if (wrapper.current !== null) wrapper.current.style.opacity = String(1 - current.fade);
      if (current.moves) raf = requestAnimationFrame(frame);
    };
    frame(performance.now());
    if (moves) raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [visible, moves, islandId, version]);

  const name = getIsland(islandId).name;
  return (
    <>
      <p style={SR_ONLY} role="status" aria-live="polite">
        {view.status === null ? "" : `Loading ${name}`}
      </p>
      {visible && typeof document !== "undefined"
        ? createPortal(
            <div data-island-loading="" style={LAYER}>
              {/* The game's signs, card and plank stay out of sight while the picture is up, also while it fades: they come in with the flight. */}
              <style>{KIT_AWAY}</style>
              <div ref={wrapper} style={{ position: "absolute", inset: 0 }}>
                <canvas ref={canvas} aria-hidden="true" style={FILL} />
                <div style={SIGN} aria-hidden="true">
                  {NAILS.map((n, i) => (
            <span key={i} style={{ ...NAIL, ...n }} />
          ))}
          {/* eslint-disable-next-line @next/next/no-img-element -- a small fixed picture, no layout shift */}
          <img src={`/loading/${islandId}/name.webp`} alt={name} style={nameStyle(islandId)} />
                  <span style={POST} />
                </div>
              </div>
              <canvas ref={bossyCanvas} aria-hidden="true" style={FILL} />
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

const FILL = { position: "absolute", inset: 0, width: "100%", height: "100%" } as const;
const LAYER = { position: "fixed", inset: 0, zIndex: 9000, overflow: "hidden", pointerEvents: "auto", cursor: "progress" } as const;
const SR_ONLY = { position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" } as const;
