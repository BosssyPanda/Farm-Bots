/**
 * Loads the self-hosted Monaco (public/monaco/vs, copied by scripts/ui/copy-monaco.mjs) once per page, and
 * only when asked: founder ruling 2026-12-13, "When you reach for the code (rec)". The kit asks on the first
 * pointerenter onto the clipboard or the first focusin inside it; until then the page shows the code as
 * coloured text and downloads nothing of Monaco. Monaco has its own 1,200 KB gzip budget.
 */
import type * as MonacoApi from "monaco-editor";
import { useSyncExternalStore } from "react";

/**
 * The loaded Monaco API, typed from monaco-editor's own root types. @monaco-editor/react's Monaco type
 * imports monaco-editor/esm/vs/editor/editor.api, a path monaco-editor 0.58's exports map does not resolve,
 * so under skipLibCheck it silently types as any.
 */
export type Monaco = typeof MonacoApi;

/** Our own origin: the editor never asks a CDN for anything (AGENTS.md 6.4). */
export const MONACO_VS_PATH = "/monaco/vs";

export type MonacoLoad =
  | { readonly status: "idle" }
  | { readonly status: "loading" }
  | { readonly status: "ready"; readonly monaco: Monaco }
  | { readonly status: "failed"; readonly error: Error };

const IDLE: MonacoLoad = Object.freeze({ status: "idle" });
const LOADING: MonacoLoad = Object.freeze({ status: "loading" });

let current: MonacoLoad = IDLE;
const listeners = new Set<() => void>();

function publish(next: MonacoLoad): void {
  current = next;
  listeners.forEach((listener) => listener());
}

async function loadMonaco(): Promise<Monaco> {
  const { loader } = await import("@monaco-editor/react");
  loader.config({ paths: { vs: MONACO_VS_PATH } });
  return loader.init();
}

function asError(error: unknown): Error {
  return error instanceof Error ? error : new Error(`Monaco did not load: ${String(error)}`);
}

/** Starts the download; a no-op while loading or once ready. After a failure it tries again. */
export function requestMonaco(): void {
  if (current.status === "loading" || current.status === "ready") return;
  publish(LOADING);
  void loadMonaco().then(
    (monaco) => publish({ status: "ready", monaco }),
    (error: unknown) => publish({ status: "failed", error: asError(error) }),
  );
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useMonacoLoad(): MonacoLoad {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => IDLE,
  );
}
