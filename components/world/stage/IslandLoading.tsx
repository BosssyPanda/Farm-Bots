"use client";

import { useEffect, useRef, useSyncExternalStore, type ReactElement } from "react";
import { createPortal } from "react-dom";
import { getIsland, type IslandId } from "@/components/world/islands/registry";
import { backdropColours } from "./islandBackdrop";
import { fallOf, loadingUnavailable, loadingVersion, readLoading, setLoadingPieces, subscribeLoading } from "./loadingHub";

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
  const [meta, island, ids, bossy] = await Promise.all([
    fetch(`${base}/meta.json`).then((r) => r.json() as Promise<Meta>),
    loadImage(`${base}/island.webp`),
    loadImage(`${base}/ids.png`),
    loadImage(`${base}/bossy.webp`),
  ]);
  const pieces = cutPieces(pixelsOf(island, meta.width, meta.height), pixelsOf(ids, meta.width, meta.height), meta.groups);
  return { meta, pieces, bossy };
}

interface Cloud {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly speed: number;
}
/** Slow blocky clouds in the picture's own space (1536 x 960), the same few for every island. */
const CLOUDS: ReadonlyArray<Cloud> = [
  { x: 40, y: 150, w: 330, h: 90, speed: 5 },
  { x: 1180, y: 80, w: 260, h: 70, speed: 4 },
  { x: 560, y: 40, w: 200, h: 46, speed: 6 },
  { x: 900, y: 700, w: 380, h: 96, speed: 7 },
  { x: -80, y: 640, w: 300, h: 80, speed: 5 },
  { x: 1300, y: 420, w: 220, h: 60, speed: 6 },
];

const outCubic = (p: number): number => 1 - (1 - p) ** 3;

function drawCloud(ctx: CanvasRenderingContext2D, c: Cloud, x: number, scale: number, dx: number): void {
  const px = dx + x * scale;
  const py = c.y * scale;
  const w = c.w * scale;
  const h = c.h * scale;
  // 3 stacked slabs make the block shape; the lowest side is a light pink, never grey or brown.
  const slabs: ReadonlyArray<readonly [number, number, number, number]> = [
    [0, 0.35, 1, 0.65],
    [0.12, 0.05, 0.62, 0.4],
    [0.5, 0.18, 0.4, 0.32],
  ];
  for (const [sx, sy, sw, sh] of slabs) {
    ctx.fillStyle = "rgba(255,255,255,0.93)";
    ctx.fillRect(px + sx * w, py + sy * h, sw * w, sh * h);
    ctx.fillStyle = "rgba(255,214,224,0.55)";
    ctx.fillRect(px + sx * w, py + (sy + sh) * h - h * 0.14, sw * w, h * 0.14);
  }
}

export function IslandLoading({ islandId }: { readonly islandId: IslandId }): ReactElement {
  const version = useSyncExternalStore(subscribeLoading, loadingVersion, loadingVersion);
  const view = readLoading();
  const wrapper = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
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

  useEffect(() => {
    if (!visible) return undefined;
    let raf = 0;
    let last = performance.now();
    const [top, horizon] = backdropColours(islandId);
    const frame = (now: number): void => {
      const el = canvas.current;
      const ctx = el?.getContext("2d");
      const current = readLoading();
      if (el !== null && el !== undefined && ctx !== null && ctx !== undefined) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const cw = Math.round(window.innerWidth * dpr);
        const ch = Math.round(window.innerHeight * dpr);
        if (el.width !== cw || el.height !== ch) {
          el.width = cw;
          el.height = ch;
        }
        const dt = Math.min((now - last) / 1000, 0.1);
        last = now;
        const sky = ctx.createLinearGradient(0, 0, 0, ch);
        sky.addColorStop(0, top);
        sky.addColorStop(1, horizon);
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, cw, ch);
        const a = assets.current;
        const scale = (ch / (a?.meta.height ?? 960));
        const dx = (cw - (a?.meta.width ?? 1536) * scale) / 2;
        const t = now / 1000;
        for (const c of CLOUDS) {
          const span = 1536 + c.w + 160;
          const x = current.moves ? ((c.x + c.speed * t + 80 + c.w) % span) - c.w - 80 : c.x;
          drawCloud(ctx, c, x, scale, dx);
        }
        if (a !== null) {
          let highest: number | null = null;
          let nearHighest: number | null = null;
          const [bx, by, bw, bh] = a.meta.bossyBox;
          const feetX = bx + bw / 2;
          a.pieces.forEach((piece, index) => {
            const p = fallOf(index);
            if (p <= 0) return;
            const eased = outCubic(p);
            const drop = (1 - eased) * 0.55 * a.meta.height;
            if (p >= 1) {
              highest = highest === null ? piece.y : Math.min(highest, piece.y);
              if (piece.x < feetX + 120 && piece.x + piece.canvas.width > feetX - 120) nearHighest = nearHighest === null ? piece.y : Math.min(nearHighest, piece.y);
            }
            ctx.globalAlpha = Math.min(1, p * 3);
            ctx.drawImage(piece.canvas, dx + piece.x * scale, (piece.y - drop) * scale, piece.canvas.width * scale, piece.canvas.height * scale);
          });
          ctx.globalAlpha = 1;
          // Bossy stands on the highest piece that has landed near him, or on the highest anywhere, or low in the sky before anything came.
          const finished = current.landed >= a.pieces.length && a.pieces.length > 0;
          const standY = finished ? by + bh : Math.min(by + bh, ((nearHighest ?? highest) ?? a.meta.height * 0.8));
          const bossyY = standing.current === null || !current.moves ? standY : standing.current + (standY - standing.current) * (1 - Math.exp(-dt * 7));
          standing.current = bossyY;
          const bob = current.moves ? Math.sin(t * 2.2) * 5 : 0;
          ctx.drawImage(a.bossy, dx + bx * scale, (bossyY - bh + bob) * scale, bw * scale, bh * scale);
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
      {visible && typeof document !== "undefined" ? createPortal(
        <div ref={wrapper} data-island-loading="" style={LAYER}>
          <canvas ref={canvas} aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
          <div style={SIGN} aria-hidden="true">
            <p style={NAME}>{name}</p>
            <span style={{ ...POST, left: "18%" }} />
          </div>
        </div>,
        document.body,
      ) : null}
    </>
  );
}

const LAYER = { position: "fixed", inset: 0, zIndex: 9000, overflow: "hidden", pointerEvents: "auto", cursor: "progress" } as const;
const SR_ONLY = { position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" } as const;
const SIGN = {
  position: "absolute",
  left: "2.2vw",
  bottom: "6vh",
  width: "clamp(200px, 20vw, 380px)",
  aspectRatio: "380 / 104",
  display: "grid",
  placeItems: "center",
  boxSizing: "border-box",
  border: "4px solid #6b4528",
  borderRadius: 8,
  background: "linear-gradient(#95623a 0 33.3%, #6b4528 33.3% calc(33.3% + 3px), #8d5c36 calc(33.3% + 3px) 66.6%, #6b4528 66.6% calc(66.6% + 3px), #855631 calc(66.6% + 3px))",
  boxShadow: "0 8px 0 rgba(43, 29, 20, 0.28)",
} as const;
const NAME = {
  margin: 0,
  color: "#faf4e6",
  fontFamily: 'var(--font-fredoka), "Fredoka", ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif',
  fontWeight: 700,
  fontSize: "clamp(22px, 2.6vw, 48px)",
  letterSpacing: "0.02em",
  lineHeight: 1,
  whiteSpace: "nowrap",
  textShadow: "0 4px 0 #2b1d14",
} as const;
const POST = { position: "absolute", bottom: -34, width: 14, height: 34, background: "#6b4528" } as const;
