/**
 * Where the name tags go: each hangs under its marker, and when 2 would overlap the later one steps down (and keeps a thin line up to
 * its marker). Pure maths over the markers' places in the window; the screen draws the result and a test checks it at 3 widths.
 */
export interface TagInput {
  readonly k: number;
  readonly title: string;
  /** The marker's centre in the window, in CSS px. */
  readonly x: number;
  readonly y: number;
  /** The marker's half height in px: the tag hangs under it. */
  readonly half: number;
}

export interface PlacedTag {
  readonly k: number;
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
  /** How far below its marker's own place it was pushed, in px (a line joins them). */
  readonly shift: number;
}

const STEP = 17;
const GAP = 3;
const CHAR = 6.7;

/** The size a tag takes: 1 or 2 lines of 13 px text, at most `maxWidth` wide. */
export function tagSize(title: string, maxWidth: number): { width: number; height: number } {
  const text = title.length * (maxWidth < 110 ? 6.1 : CHAR);
  const width = Math.min(maxWidth, Math.max(56, text + 18));
  const lines = Math.max(1, Math.ceil(text / (width - 18)));
  return { width, height: lines * 15 + 14 };
}

/** The tags' places for a window `width` px wide. Tags never leave the window's sides; the vertical push stops at `limit`. */
export function placeTags(inputs: readonly TagInput[], width: number, gap = 4): PlacedTag[] {
  const maxWidth = width < 1200 ? 92 : 132;
  const placed: PlacedTag[] = [];
  const order = [...inputs].sort((a, b) => a.x - b.x || a.k - b.k);
  for (const tag of order) {
    const size = tagSize(tag.title, maxWidth);
    const left = Math.max(GAP, Math.min(width - size.width - GAP, tag.x - size.width / 2));
    const base = tag.y + tag.half + gap;
    let top = base;
    for (let guard = 0; guard < 40; guard += 1) {
      const clash = placed.some((other) => left < other.left + other.width + GAP && left + size.width + GAP > other.left && top < other.top + other.height + GAP && top + size.height + GAP > other.top);
      if (!clash) break;
      top += STEP;
    }
    placed.push({ k: tag.k, left, top, width: size.width, height: size.height, shift: top - base });
  }
  return placed.sort((a, b) => a.k - b.k);
}
