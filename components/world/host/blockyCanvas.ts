/**
 * The block island's lens and render scale, from the sample shell (look-samples commit 6362a5d, main.js):
 * FOV 30, clip 0.5 to 2000 m, device pixel ratio at most 1.5. A module of constants only, so the stage reads
 * the ratio cap without loading the block island's code.
 */
export const BLOCKY_CANVAS = Object.freeze({ fov: 30, near: 0.5, far: 2000, maxDpr: 1.5 });
