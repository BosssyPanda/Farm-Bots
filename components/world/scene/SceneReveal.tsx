"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useDeferredValue, useEffect, useLayoutEffect, useRef, useState, type ReactElement, type ReactNode } from "react";
import type { Object3D } from "three";
import type { SceneActivity } from "./sceneBridge";
import { nextTask, warmUp } from "./sceneWarmup";

interface SceneRevealProps {
  readonly activity: SceneActivity;
  /** The view's 3D contents. */
  readonly children: ReactNode;
  /** Mounted once the view is drawn: whatever tells the DOM the scene is ready. */
  readonly afterReveal?: ReactNode;
}

/**
 * Sets a view up without long main-thread tasks (lead note 3 in brief-world-w4): the contents mount in a
 * deferred, time-sliced render, then each top-level object's shaders compile in a task of its own
 * (sceneWarmup.ts), and only then is the first frame drawn. Until then the view holds the frames, so the
 * canvas keeps showing the previous view, or the sky behind it. A failure reaches the error boundary.
 */
export function SceneReveal({ activity, children, afterReveal }: SceneRevealProps): ReactElement {
  const mounted = useDeferredValue(true, false);
  const [revealed, setRevealed] = useState(false);
  const [failure, setFailure] = useState<Error | null>(null);
  const release = useRef<(() => void) | null>(null);
  const get = useThree((state) => state.get);

  useLayoutEffect(() => {
    const releaseHold = activity.hold();
    release.current = releaseHold;
    return releaseHold;
  }, [activity]);

  useEffect(() => {
    if (!mounted) return undefined;
    let gone = false;
    const { gl, scene, camera } = get();
    const steps = {
      compile: (object: Object3D) => gl.compileAsync(object, camera, scene),
      nextTask,
      stopped: () => gone || gl.getContext().isContextLost(),
    };
    void warmUp([...scene.children], steps).then(
      () => {
        if (gone) return;
        release.current?.();
        setRevealed(true);
        get().invalidate();
      },
      (error: unknown) => {
        if (!gone) setFailure(error instanceof Error ? error : new Error(String(error)));
      },
    );
    return () => {
      gone = true;
    };
  }, [get, mounted]);

  if (failure !== null) throw failure;
  return (
    <>
      {mounted ? children : null}
      {revealed ? afterReveal : null}
    </>
  );
}

/** Holds the frames while mounted: the fallback while a view's code loads. */
export function FrameHold({ activity }: { readonly activity: SceneActivity }): null {
  useLayoutEffect(() => activity.hold(), [activity]);
  return null;
}

/** Tells the DOM side the view is ready while mounted (put it in SceneReveal's afterReveal). */
export function ReadySignal({ onReady }: { readonly onReady: (ready: boolean) => void }): null {
  useEffect(() => {
    onReady(true);
    return () => onReady(false);
  }, [onReady]);
  return null;
}

/**
 * Draws each frame R3F runs, except while a view holds the frames. A positive render priority hands the
 * drawing to this one callback, after every other frame callback has updated the scene. A view with its own
 * painter (the blocky island's composer) draws instead of the plain render.
 */
export function RenderGate({ activity }: { readonly activity: SceneActivity }): null {
  useFrame((state, delta) => {
    if (activity.read().held) return;
    const painter = activity.painter();
    if (painter === null) state.gl.render(state.scene, state.camera);
    else painter(delta);
  }, 1);
  return null;
}
