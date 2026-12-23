/**
 * The paper scrolls, not the editor: the editor is as tall as its code, so Monaco has nothing to scroll and the browser does not know where
 * its caret stands. This keeps the caret's line in the part of the paper that can be seen while the player types or walks with the arrow
 * keys. Without it, in a program longer than the paper, a player typed below the edge and saw nothing (found 2026-12-24).
 */
import type { IDisposable, IPosition, editor } from "monaco-editor";

/** The scrolled paper of the clipboard, and what lies on its lower edge (components/screens/kit/CodeClipboard.tsx). */
export const PAPER_ATTRIBUTE = "data-kit-paper";
export const PAPER_END_ATTRIBUTE = "data-kit-paper-end";
const LOWER_EDGE = `[${PAPER_END_ATTRIBUTE}], [data-kit-signs]`;

/** Changes that are no typing and no walking: a click, and code put in from outside. */
const ELSEWHERE: ReadonlySet<string> = new Set(["mouse", "api", "model", "restoreState"]);
/** monaco.editor CursorChangeReason.ContentFlush: the whole code was replaced. */
const CONTENT_FLUSH = 1;

/**
 * How far the paper has to scroll (px, down is positive) so that a line stands between the visible part's `from` and `to`, with 1 line of air
 * above and below; 0 when it does. In a part too small for that the line itself comes first.
 */
export function paperShift(line: { readonly top: number; readonly height: number }, from: number, to: number): number {
  const below = line.top + 2 * line.height - to;
  if (below > 0) return Math.min(below, line.top - from);
  const above = line.top - line.height - from;
  return above < 0 ? above : 0;
}

/** Scrolls the paper around `inside` so that a line (its place on the screen) can be seen. */
function showOnPaper(inside: HTMLElement, line: { readonly top: number; readonly height: number }): void {
  const paper = inside.closest<HTMLElement>(`[${PAPER_ATTRIBUTE}]`);
  if (paper === null) return;
  const box = paper.getBoundingClientRect();
  const edges = [...paper.querySelectorAll(LOWER_EDGE)].map((end) => end.getBoundingClientRect()).filter((end) => end.height > 0).map((end) => end.top);
  const shift = paperShift(line, box.top, Math.min(box.bottom, ...edges));
  if (shift !== 0) paper.scrollTop += shift;
}

function bringIntoView(created: editor.IStandaloneCodeEditor, position: IPosition | null = created.getPosition()): void {
  const host = created.getContainerDomNode();
  const at = position === null ? null : created.getScrolledVisiblePosition(position);
  if (at !== null) showOnPaper(host, { top: host.getBoundingClientRect().top + at.top, height: at.height });
}

/** The note and the printout come up with the reason and take room from the code: the line is brought into view again when they stand. */
const SETTLED_MS = 260;

/**
 * Brings the line that the reason names into view, in the live editor or in the still page that stands there before it (`host` holds the page,
 * its marked line has data-marked). Without it, "Line 14 …" stood under lines 1 to 4 in a small window (found 2026-12-24). Returns the clean-up.
 */
export function showMarkedLine(host: HTMLElement, created: editor.IStandaloneCodeEditor | null, line: number): () => void {
  const show = (): void => {
    if (created !== null) return bringIntoView(created, { lineNumber: line, column: 1 });
    const row = host.querySelector('[data-marked="true"]')?.getBoundingClientRect();
    if (row !== undefined) showOnPaper(host, row);
  };
  const frame = window.requestAnimationFrame(show);
  const settled = window.setTimeout(show, SETTLED_MS);
  return () => {
    window.cancelAnimationFrame(frame);
    window.clearTimeout(settled);
  };
}

/** Follows the caret of a live editor until it is disposed. */
export function followCaret(created: editor.IStandaloneCodeEditor): IDisposable {
  let frame = 0;
  // 2 frames: a new line makes the editor taller only after React has drawn its new height.
  const follow = (frames: number): void => {
    window.cancelAnimationFrame(frame);
    frame = window.requestAnimationFrame(() => {
      bringIntoView(created);
      if (frames > 1) follow(frames - 1);
    });
  };
  const moved = created.onDidChangeCursorPosition(({ source, reason }) => {
    if (!ELSEWHERE.has(source) && reason !== CONTENT_FLUSH) follow(2);
  });
  return {
    dispose: () => {
      window.cancelAnimationFrame(frame);
      moved.dispose();
    },
  };
}
