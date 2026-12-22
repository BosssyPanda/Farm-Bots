/** A hand-drawn look for SVG strokes: a deterministic wobble, so the same card draws the same lines every time. */
function noise(seed: number, step: number): number {
  const x = Math.sin(seed * 127.1 + step * 311.7) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

export type Point = readonly [x: number, y: number];

/** A pen line through `points`: a point about every 16 px, each off the straight line by up to `wobble` px; the corners stay exact. */
export function penPath(points: readonly Point[], seed: number, wobble = 1.4): string {
  const out: string[] = [];
  let step = 0;
  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i];
    const b = points[i + 1];
    if (a === undefined || b === undefined) continue;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const pieces = Math.max(1, Math.round(length / 16));
    const nx = length === 0 ? 0 : -(b[1] - a[1]) / length;
    const ny = length === 0 ? 0 : (b[0] - a[0]) / length;
    for (let k = i === 0 ? 0 : 1; k <= pieces; k += 1) {
      const t = k / pieces;
      step += 1;
      const off = k === pieces || (i === 0 && k === 0) ? 0 : noise(seed, step) * wobble;
      out.push(`${(a[0] + (b[0] - a[0]) * t + nx * off).toFixed(1)},${(a[1] + (b[1] - a[1]) * t + ny * off).toFixed(1)}`);
    }
  }
  const [first, ...rest] = out;
  return first === undefined ? "" : `M${first}${rest.map((p) => ` L${p}`).join("")}`;
}
