import type { Page } from "@playwright/test";

/**
 * The idea of the sample's tools/screen-audit.js (look-samples commit 6362a5d), ported to the kit's
 * data attributes: no two HUD parts overlap, no text is clipped, every text has at least 4.5:1 contrast
 * (3:1 for large text) against its own computed background. Runs inside the page.
 */
export interface ContrastFail {
  readonly el: string;
  readonly text: string;
  readonly fg: string;
  readonly bg: string;
  readonly ratio: number;
  readonly need: number;
}

export interface ScreenAudit {
  readonly parts: readonly string[];
  readonly overlaps: readonly string[];
  readonly offscreen: readonly string[];
  readonly clipped: readonly string[];
  readonly textChecked: number;
  readonly contrastFails: readonly ContrastFail[];
}

export function auditScreen(page: Page): Promise<ScreenAudit> {
  return page.evaluate((): ScreenAudit => {
    type Rgb = [number, number, number];
    const PARTS = ["island", "objective", "level", "coins", "crops", "sky", "sound", "card", "printout", "cardTab", "runPhase", "run", "results", "tour", "reset", "help"];
    const root = document.querySelector("[data-kit-root]");
    if (root === null) throw new Error("no [data-kit-root] on the page");

    const lum = ([r, g, b]: Rgb): number => {
      const f = (v: number): number => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const ratio = (a: Rgb, b: Rgb): number => {
      const [hi = 0, lo = 0] = [lum(a), lum(b)].sort((p, q) => q - p);
      return (hi + 0.05) / (lo + 0.05);
    };
    const parse = (s: string): { rgb: Rgb; a: number } | null => {
      const m = /rgba?\(([^)]+)\)/.exec(s);
      if (m === null || m[1] === undefined) return null;
      const p = m[1].split(/[ ,/]+/).map(Number);
      return { rgb: [p[0] ?? 0, p[1] ?? 0, p[2] ?? 0], a: p.length > 3 ? (p[3] ?? 1) : 1 };
    };
    const solids = (s: string): Rgb[] =>
      [...s.matchAll(/rgba?\([^)]+\)/g)].map((m) => parse(m[0])).filter((c): c is { rgb: Rgb; a: number } => c !== null && c.a > 0.99).map((c) => c.rgb);
    const hex = (c: Rgb): string => `#${c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("").toUpperCase()}`;
    const label = (el: Element): string => el.getAttribute("data-kit-part") ?? `${el.tagName.toLowerCase()}.${String(el.className).split(" ")[0] ?? ""}`;
    const isShown = (el: Element): boolean => {
      if (el.getClientRects().length === 0) return false;
      for (let n: Element | null = el; n !== null; n = n.parentElement) {
        const cs = getComputedStyle(n);
        if (cs.visibility === "hidden" || cs.display === "none" || Number(cs.opacity) < 0.05) return false;
      }
      return true;
    };

    const backsOf = (el: Element): Rgb[] | null => {
      const sibling: [string, string][] = [
        ['[role="radio"][aria-checked="true"]', '[data-kit="seg-thumb"]'],
        ["[data-kit=hex] *", '[data-kit=hex] svg [fill]:not([fill="none"])'],
      ];
      for (const [match, back] of sibling) {
        if (!el.matches(match)) continue;
        const scope = el.closest("[data-kit=hex], [role=radiogroup]");
        const node = scope?.querySelector(back);
        if (node === null || node === undefined || !isShown(node)) continue;
        const cs = getComputedStyle(node);
        const c = parse(node instanceof SVGElement ? cs.fill : cs.backgroundColor);
        if (c !== null && c.a > 0.99) return [c.rgb];
      }
      for (let n: Element | null = el; n !== null; n = n.parentElement) {
        const cs = getComputedStyle(n);
        if (cs.backgroundImage.includes("gradient") && !n.matches("[data-kit=code-wrap], [data-kit=rules]")) {
          const stops = solids(cs.backgroundImage);
          const base = parse(cs.backgroundColor);
          if (base !== null && base.a > 0.99) stops.push(base.rgb);
          if (stops.length > 0) return stops;
        }
        const c = parse(cs.backgroundColor);
        if (c !== null && c.a > 0.99) return [c.rgb];
      }
      return null;
    };

    const contrastFails: ContrastFail[] = [];
    let textChecked = 0;
    for (const el of root.querySelectorAll("*")) {
      if (el.closest(".sr-only, svg") !== null) continue;
      const text = [...el.childNodes].filter((n) => n.nodeType === 3 && (n.textContent ?? "").trim() !== "").map((n) => (n.textContent ?? "").trim()).join(" ");
      if (text === "" || !isShown(el)) continue;
      const cs = getComputedStyle(el);
      const fg = parse(cs.color);
      const backs = backsOf(el);
      if (fg === null || backs === null) continue;
      const size = parseFloat(cs.fontSize);
      const need = size >= 24 || (size >= 18.66 && Number(cs.fontWeight) >= 700) ? 3 : 4.5;
      textChecked += 1;
      for (const back of backs) {
        const r = ratio(fg.rgb, back);
        if (r < need) contrastFails.push({ el: label(el), text: text.slice(0, 30), fg: hex(fg.rgb), bg: hex(back), ratio: Number(r.toFixed(2)), need });
      }
    }

    const vw = document.documentElement.clientWidth;
    const vh = document.documentElement.clientHeight;
    const rects: Record<string, DOMRect> = {};
    for (const part of PARTS) {
      const el = root.querySelector(`[data-kit-part="${part}"]`);
      if (el === null || !isShown(el)) continue;
      if (part === "runPhase" && (el.textContent ?? "").trim() === "") continue;
      rects[part] = el.getBoundingClientRect();
    }
    const keys = Object.keys(rects);
    const offscreen = keys.filter((k) => {
      const r = rects[k];
      return r !== undefined && (r.left < 0 || r.top < -60 || r.right > vw || r.bottom > vh);
    });
    const overlaps: string[] = [];
    for (let i = 0; i < keys.length; i += 1) {
      for (let j = i + 1; j < keys.length; j += 1) {
        const a = rects[keys[i] ?? ""];
        const b = rects[keys[j] ?? ""];
        if (a === undefined || b === undefined) continue;
        const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (w > 1 && h > 1) overlaps.push(`${keys[i]} x ${keys[j]} (${Math.round(w)}x${Math.round(h)})`);
      }
    }

    const clipped: string[] = [];
    for (const el of root.querySelectorAll("*")) {
      if (!isShown(el) || el.closest(".sr-only") !== null) continue;
      if (![...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? "").trim() !== "")) continue;
      if (getComputedStyle(el).overflowX !== "visible" && el.scrollWidth > el.clientWidth + 1) clipped.push(`${label(el)} ${el.scrollWidth}>${el.clientWidth}`);
    }
    const wrap = root.querySelector("[data-kit=code-wrap]");
    if (wrap !== null && isShown(wrap)) {
      const edge = wrap.getBoundingClientRect().right;
      for (const tx of wrap.querySelectorAll("code")) {
        const range = document.createRange();
        range.selectNodeContents(tx);
        if (range.getBoundingClientRect().right > edge - 6) clipped.push(`code line ${tx.closest("li")?.getAttribute("data-line") ?? "?"} reaches the paper edge`);
      }
      if (wrap.scrollWidth > wrap.clientWidth + 1) clipped.push(`code area scrolls sideways ${wrap.scrollWidth}>${wrap.clientWidth}`);
    }
    return { parts: keys, overlaps, offscreen, clipped, textChecked, contrastFails };
  });
}
