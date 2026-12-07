import type { Page } from "@playwright/test";

export interface DiffResult {
  width: number;
  height: number;
  pixels: number;
  /** Pixels where any RGB channel differs at all. */
  exactDiff: number;
  /** Pixels where any RGB channel differs by more than `threshold` (0-255). */
  tolerantDiff: number;
  exactPct: number;
  tolerantPct: number;
  threshold: number;
  /** Optional PNG (base64) marking tolerant differences in red over a dimmed copy of `a`. */
  diffPngBase64?: string;
}

interface RawDiff {
  width: number;
  height: number;
  exactDiff: number;
  tolerantDiff: number;
  diffPngBase64?: string;
}

const round3 = (n: number): number => Math.round(n * 1000) / 1000;

/**
 * Pixel diff of two PNG screenshots, computed inside the browser with
 * OffscreenCanvas, so no image library is needed. `page` can be any open page
 * (an about:blank page is enough).
 */
export async function diffPngs(
  page: Page,
  a: Buffer,
  b: Buffer,
  options: { threshold?: number; withImage?: boolean } = {},
): Promise<DiffResult> {
  const threshold = options.threshold ?? 16;
  const raw: RawDiff = await page.evaluate(
    async ({ a64, b64, limit, withImage }) => {
      const load = async (base64: string): Promise<ImageBitmap> => {
        const response = await fetch(`data:image/png;base64,${base64}`);
        return createImageBitmap(await response.blob());
      };
      const [imgA, imgB] = await Promise.all([load(a64), load(b64)]);
      if (imgA.width !== imgB.width || imgA.height !== imgB.height) {
        throw new Error(`size mismatch: ${imgA.width}x${imgA.height} vs ${imgB.width}x${imgB.height}`);
      }
      const width = imgA.width;
      const height = imgA.height;
      const read = (img: ImageBitmap): Uint8ClampedArray => {
        const canvas = new OffscreenCanvas(width, height);
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) throw new Error("2d context unavailable");
        ctx.drawImage(img, 0, 0);
        return ctx.getImageData(0, 0, width, height).data;
      };
      const da = read(imgA);
      const db = read(imgB);
      const out = withImage ? new Uint8ClampedArray(da.length) : null;
      let exactDiff = 0;
      let tolerantDiff = 0;
      for (let i = 0; i < da.length; i += 4) {
        const d = Math.max(
          Math.abs(da[i] - db[i]),
          Math.abs(da[i + 1] - db[i + 1]),
          Math.abs(da[i + 2] - db[i + 2]),
        );
        if (d > 0) exactDiff++;
        const hit = d > limit;
        if (hit) tolerantDiff++;
        if (out) {
          out[i] = hit ? 255 : da[i] * 0.3;
          out[i + 1] = hit ? 0 : da[i + 1] * 0.3;
          out[i + 2] = hit ? 0 : da[i + 2] * 0.3;
          out[i + 3] = 255;
        }
      }
      let diffPngBase64: string | undefined;
      if (out) {
        const canvas = new OffscreenCanvas(width, height);
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("2d context unavailable");
        ctx.putImageData(new ImageData(out, width, height), 0, 0);
        const blob = await canvas.convertToBlob({ type: "image/png" });
        const bytes = new Uint8Array(await blob.arrayBuffer());
        let binary = "";
        for (let i = 0; i < bytes.length; i += 0x8000) {
          binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        }
        diffPngBase64 = btoa(binary);
      }
      return { width, height, exactDiff, tolerantDiff, diffPngBase64 };
    },
    { a64: a.toString("base64"), b64: b.toString("base64"), limit: threshold, withImage: Boolean(options.withImage) },
  );
  const pixels = raw.width * raw.height;
  return {
    ...raw,
    pixels,
    threshold,
    exactPct: round3((100 * raw.exactDiff) / pixels),
    tolerantPct: round3((100 * raw.tolerantDiff) / pixels),
  };
}

/**
 * Lays PNG screenshots of equal size side by side, each with a caption band,
 * and returns one JPEG. Used for before | after | diff review images.
 */
export async function sideBySide(
  page: Page,
  pngs: Buffer[],
  options: { scale?: number; quality?: number; labels?: string[] } = {},
): Promise<Buffer> {
  const base64: string = await page.evaluate(
    async ({ images, scale, quality, labels }) => {
      const bitmaps = await Promise.all(
        images.map(async (b64) => createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob())),
      );
      const gap = 8;
      const band = 32;
      const w = Math.round(bitmaps[0].width * scale);
      const h = Math.round(bitmaps[0].height * scale);
      const canvas = new OffscreenCanvas(bitmaps.length * w + (bitmaps.length - 1) * gap, h + band);
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("2d context unavailable");
      ctx.fillStyle = "#17130F";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.font = "600 16px sans-serif";
      bitmaps.forEach((bitmap, i) => {
        const x = i * (w + gap);
        ctx.drawImage(bitmap, x, band, w, h);
        ctx.fillStyle = "#F7EFE2";
        ctx.fillText(labels[i] ?? "", x + 8, 22);
      });
      const blob = await canvas.convertToBlob({ type: "image/jpeg", quality });
      const bytes = new Uint8Array(await blob.arrayBuffer());
      let binary = "";
      for (let i = 0; i < bytes.length; i += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      }
      return btoa(binary);
    },
    {
      images: pngs.map((png) => png.toString("base64")),
      scale: options.scale ?? 0.5,
      quality: options.quality ?? 0.85,
      labels: options.labels ?? [],
    },
  );
  return Buffer.from(base64, "base64");
}
