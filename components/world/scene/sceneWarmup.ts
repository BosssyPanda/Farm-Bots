/**
 * Scene setup in short tasks (brief-world-w4, lead note 3: under 200 ms of blocking time on the 3D routes):
 * the shaders of each top-level object compile in a task of their own, and the GPU finishes them in the
 * background (renderer.compileAsync uses KHR_parallel_shader_compile), so the first drawn frame never waits
 * on a compile. Pure: the canvas side passes the steps in.
 */

export interface WarmupSteps<T> {
  /** Compiles one object's materials; resolves once they are ready to draw. */
  readonly compile: (object: T) => Promise<unknown>;
  /** Ends the current task; resolves in a later one. */
  readonly nextTask: () => Promise<void>;
  /** True once the view is gone or the WebGL context is lost: stop compiling. */
  readonly stopped: () => boolean;
}

/** Compiles the objects one task at a time; true when every object compiled, false when it stopped first. */
export async function warmUp<T>(objects: ReadonlyArray<T>, steps: WarmupSteps<T>): Promise<boolean> {
  for (const object of objects) {
    if (steps.stopped()) return false;
    await steps.compile(object);
    await steps.nextTask();
  }
  return !steps.stopped();
}

/** A new macrotask, so the browser can paint and handle input in between. */
export function nextTask(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}
