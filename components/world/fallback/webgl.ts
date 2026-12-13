"use client";

import { useEffect, useState } from "react";

/** Opens a WebGL2 context on a spare canvas and releases it at once: browsers keep only a few alive. */
export function openWebGL2(): boolean {
  const context = document.createElement("canvas").getContext("webgl2");
  context?.getExtension("WEBGL_lose_context")?.loseContext();
  return context !== null;
}

export interface WebGLProbe {
  /** Whether WebGL2 opens here: probed once, in a task of its own (never inside the caller's). */
  probe(): Promise<boolean>;
  /** The answer once known, else null. */
  peek(): boolean | null;
}

export function createWebGLProbe(open: () => boolean = openWebGL2): WebGLProbe {
  let answer: boolean | null = null;
  let pending: Promise<boolean> | null = null;
  return {
    probe: () => {
      if (answer !== null) return Promise.resolve(answer);
      pending ??= new Promise((resolve) => {
        setTimeout(() => {
          answer = open();
          resolve(answer);
        }, 0);
      });
      return pending;
    },
    peek: () => answer,
  };
}

/** The page's one probe (three 0.187 needs WebGL2); kept off the scene's setup (lead note 3 in brief-world-w4). */
const PAGE_PROBE = createWebGLProbe();

export function probeWebGL2(): Promise<boolean> {
  return PAGE_PROBE.probe();
}

/**
 * Whether a scene may draw in 3D: null until the probe has answered, then whether WebGL2 opens here. A dev
 * page may turn 3D off (`?nowebgl=1`), and then no probe runs.
 */
export function useWebGL(forcedOff: boolean, probe: WebGLProbe = PAGE_PROBE): boolean | null {
  const [available, setAvailable] = useState<boolean | null>(probe.peek);
  useEffect(() => {
    if (forcedOff || available !== null) return undefined;
    let gone = false;
    void probe.probe().then((result) => {
      if (!gone) setAvailable(result);
    });
    return () => {
      gone = true;
    };
  }, [available, forcedOff, probe]);
  return forcedOff ? false : available;
}
