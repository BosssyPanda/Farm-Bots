/**
 * The paper scrolls, not the editor: the editor is as tall as its code, so Monaco has nothing to scroll and the browser does not know where
 * its caret stands. This keeps the caret's line in the part of the paper that can be seen while the player types or walks with the arrow
 * keys. Without it, in a program longer than the paper, a player typed below the edge and saw nothing (found 2026-12-24).
 */
import type { IDisposable, editor } from "monaco-editor";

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

function bringIntoView(created: editor.IStandaloneCodeEditor): void {
  const host = created.getContainerDomNode();
  const paper = host.closest<HTMLElement>(`[${PAPER_ATTRIBUTE}]`);
  const position = created.getPosition();
  const at = position === null ? null : created.getScrolledVisiblePosition(position);
  if (paper === null || at === null) return;
  const box = paper.getBoundingClientRect();
  const edges = [...paper.querySelectorAll(LOWER_EDGE)].map((end) => end.getBoundingClientRect()).filter((end) => end.height > 0).map((end) => end.top);
  const shift = paperShift({ top: host.getBoundingClientRect().top + at.top, height: at.height }, box.top, Math.min(box.bottom, ...edges));
  if (shift !== 0) paper.scrollTop += shift;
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
