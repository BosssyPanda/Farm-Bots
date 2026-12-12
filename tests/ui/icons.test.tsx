import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Icon } from "@/components/icons/Icon";
import { ICON_NAMES, ICON_PATHS, type IconName } from "@/components/icons/paths";

/** The set the brief names, in its order. */
const BRIEF_ICONS = [
  "play",
  "pause",
  "stop",
  "step-back",
  "step-forward",
  "skip-to-end",
  "speed",
  "settings",
  "sound",
  "mute",
  "close",
  "chevron",
  "lock",
  "check",
  "warning",
  "info",
  "wheat",
  "corn",
  "pumpkin",
  "carrot",
];

/** Centre lines stay inside the 2-22 live area of the 24 px grid. */
const LIVE_MIN = 2;
const LIVE_MAX = 22;
const EPSILON = 0.02;
const SAMPLES_PER_SEGMENT = 24;

type Point = readonly [number, number];

const TOKEN = /[MmLlHhVvCcSsAaZz]|-?(?:\d+\.?\d*|\.\d+)/g;

function cubic(p0: Point, p1: Point, p2: Point, p3: Point): Point[] {
  return Array.from({ length: SAMPLES_PER_SEGMENT + 1 }, (_, i) => {
    const t = i / SAMPLES_PER_SEGMENT;
    const u = 1 - t;
    const x = u ** 3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t ** 3 * p3[0];
    const y = u ** 3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t ** 3 * p3[1];
    return [x, y] as const;
  });
}

/** SVG arc, endpoint form, sampled through its centre form (SVG 1.1 appendix F.6.5). */
function arc(from: Point, rx: number, ry: number, large: boolean, sweep: boolean, to: Point): Point[] {
  const dx = (from[0] - to[0]) / 2;
  const dy = (from[1] - to[1]) / 2;
  const scale = Math.max(1, Math.sqrt((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry)));
  const [a, b] = [rx * scale, ry * scale];
  const numerator = a * a * b * b - a * a * dy * dy - b * b * dx * dx;
  const root = Math.sqrt(Math.max(0, numerator / (a * a * dy * dy + b * b * dx * dx))) * (large === sweep ? -1 : 1);
  const cx = (root * a * dy) / b + (from[0] + to[0]) / 2;
  const cy = (-root * b * dx) / a + (from[1] + to[1]) / 2;
  const start = Math.atan2((from[1] - cy) / b, (from[0] - cx) / a);
  let delta = Math.atan2((to[1] - cy) / b, (to[0] - cx) / a) - start;
  if (sweep && delta < 0) delta += 2 * Math.PI;
  if (!sweep && delta > 0) delta -= 2 * Math.PI;
  return Array.from({ length: SAMPLES_PER_SEGMENT + 1 }, (_, i) => {
    const angle = start + (delta * i) / SAMPLES_PER_SEGMENT;
    return [cx + a * Math.cos(angle), cy + b * Math.sin(angle)] as const;
  });
}

/** Samples every segment of a path built from M L H V C S A Z (both cases). */
function samplePath(d: string): Point[] {
  const tokens = d.match(TOKEN) ?? [];
  const points: Point[] = [];
  let i = 0;
  let command = "";
  let pen: Point = [0, 0];
  let start: Point = [0, 0];
  let lastControl: Point | null = null;
  const next = (): number => Number(tokens[i++]);
  while (i < tokens.length) {
    if (/[a-z]/i.test(tokens[i])) command = tokens[i++];
    const relative = command === command.toLowerCase();
    const base = relative ? pen : ([0, 0] as const);
    const at = (x: number, y: number): Point => [base[0] + x, base[1] + y];
    switch (command.toUpperCase()) {
      case "Z":
        pen = start;
        points.push(pen);
        lastControl = null;
        continue;
      case "M":
        pen = start = at(next(), next());
        points.push(pen);
        command = relative ? "l" : "L";
        lastControl = null;
        continue;
      case "L":
        pen = at(next(), next());
        lastControl = null;
        break;
      case "H":
        pen = [relative ? pen[0] + next() : next(), pen[1]];
        lastControl = null;
        break;
      case "V":
        pen = [pen[0], relative ? pen[1] + next() : next()];
        lastControl = null;
        break;
      case "C": {
        const [c1, c2, end] = [at(next(), next()), at(next(), next()), at(next(), next())];
        points.push(...cubic(pen, c1, c2, end));
        [pen, lastControl] = [end, c2];
        continue;
      }
      case "S": {
        const c1: Point = lastControl ? [2 * pen[0] - lastControl[0], 2 * pen[1] - lastControl[1]] : pen;
        const [c2, end] = [at(next(), next()), at(next(), next())];
        points.push(...cubic(pen, c1, c2, end));
        [pen, lastControl] = [end, c2];
        continue;
      }
      case "A": {
        const [rx, ry, rotation] = [next(), next(), next()];
        if (rotation !== 0) throw new Error(`rotated arcs are not sampled: ${d}`);
        const [large, sweep] = [next() === 1, next() === 1];
        const end = at(next(), next());
        points.push(...arc(pen, rx, ry, large, sweep, end));
        pen = end;
        lastControl = null;
        continue;
      }
      default:
        throw new Error(`unsupported path command "${command}" in ${d}`);
    }
    points.push(pen);
  }
  return points;
}

describe("icon set", () => {
  it("has exactly the twenty icons the brief names", () => {
    expect([...ICON_NAMES]).toEqual(BRIEF_ICONS);
    expect(Object.keys(ICON_PATHS).sort()).toEqual([...BRIEF_ICONS].sort());
  });

  it("samples a known circle correctly (guards the bounds check below)", () => {
    const xs = samplePath("M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z").map(([x]) => x);
    expect(Math.min(...xs)).toBeCloseTo(3, 1);
    expect(Math.max(...xs)).toBeCloseTo(21, 1);
  });

  it.each(BRIEF_ICONS as IconName[])("%s keeps its centre lines inside the live area", (name) => {
    for (const path of ICON_PATHS[name]) {
      for (const [x, y] of samplePath(path.d)) {
        expect(x).toBeGreaterThanOrEqual(LIVE_MIN - EPSILON);
        expect(x).toBeLessThanOrEqual(LIVE_MAX + EPSILON);
        expect(y).toBeGreaterThanOrEqual(LIVE_MIN - EPSILON);
        expect(y).toBeLessThanOrEqual(LIVE_MAX + EPSILON);
      }
    }
  });
});

describe("Icon", () => {
  it("draws on the 24 px grid with one 2 px round stroke in currentColor", () => {
    const { container } = render(<Icon name="settings" />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("viewBox", "0 0 24 24");
    expect(svg).toHaveAttribute("stroke", "currentColor");
    expect(svg).toHaveAttribute("stroke-width", "2");
    expect(svg).toHaveAttribute("stroke-linecap", "round");
    expect(svg).toHaveAttribute("stroke-linejoin", "round");
    expect(svg).toHaveAttribute("fill", "none");
    for (const path of container.querySelectorAll("path")) expect(path).not.toHaveAttribute("stroke-width");
  });

  it("is decorative by default", () => {
    const { container } = render(<Icon name="play" />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveAttribute("focusable", "false");
    expect(svg).not.toHaveAttribute("role");
  });

  it("becomes a named image when given a title", () => {
    render(<Icon name="wheat" title="Wheat" />);
    const image = screen.getByRole("img", { name: "Wheat" });
    expect(image).not.toHaveAttribute("aria-hidden");
  });

  it("fills solid shapes with currentColor and drops their stroke", () => {
    const { container } = render(<Icon name="wheat" />);
    const solid = [...container.querySelectorAll("path")].filter((path) => path.getAttribute("stroke") === "none");
    expect(solid.length).toBeGreaterThan(0);
    for (const path of solid) expect(path).toHaveAttribute("fill", "currentColor");
  });

  it("scales without changing the grid", () => {
    const { container } = render(<Icon name="check" size={16} />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("width", "16");
    expect(svg).toHaveAttribute("height", "16");
    expect(svg).toHaveAttribute("viewBox", "0 0 24 24");
  });
});
