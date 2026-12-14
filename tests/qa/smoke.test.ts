// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  MIN_FOCUS_INDICATOR_PX,
  judgeFocusIndicator,
  judgeOverflow,
  runningInfiniteAnimations,
  slugFromPath,
  type FocusStyle,
} from "@/e2e/qa/lib/smoke";
import { ROUTES } from "@/e2e/qa/routes";

/**
 * The pure parts of e2e/qa/smoke.pw.ts, the one smoke check every route gets
 * (founder ruling 2026-12-08, breadth-first): file slugs, the horizontal-overflow
 * judgement, the focus-indicator judgement from computed-style strings, and the
 * reduced-motion animation filter. Plus the invariants of the route list.
 */

describe("route list", () => {
  it("holds the title screen at /, v1 at /classic and the three dev pages (founder answer line 157)", () => {
    expect(ROUTES.map(({ path, kind, narrowNotice }) => ({ path, kind, narrowNotice }))).toEqual(
      expect.arrayContaining([
        { path: "/", kind: "app", narrowNotice: true },
        { path: "/classic", kind: "v1", narrowNotice: false },
        { path: "/dev/playback", kind: "dev", narrowNotice: false },
        { path: "/dev/ui", kind: "dev", narrowNotice: false },
        { path: "/dev/world", kind: "dev", narrowNotice: false },
      ]),
    );
  });

  it("gives every route a valid path and its own screenshot slug", () => {
    const paths = ROUTES.map((route) => route.path);
    const slugs = paths.map(slugFromPath);
    expect(new Set(paths).size).toBe(paths.length);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it("marks exactly the /dev/ pages as dev and only /classic as v1", () => {
    for (const route of ROUTES) {
      expect(route.kind === "dev", route.path).toBe(route.path.startsWith("/dev/"));
      expect(route.kind === "v1", route.path).toBe(route.path === "/classic");
    }
  });
});

describe("slugFromPath", () => {
  it.each([
    ["/", "root"],
    ["/dev/playback", "dev-playback"],
    ["/dev/ui", "dev-ui"],
    ["/island/home-farm", "island-home-farm"],
    ["/Codex/Java_17", "codex-java-17"],
  ])("turns %s into %s", (routePath, slug) => {
    expect(slugFromPath(routePath)).toBe(slug);
  });

  it.each([[""], ["dev/ui"], ["/dev/ui/"], ["/dev//ui"], ["/map?tab=1"], ["/map#top"], ["/---"]])(
    "rejects %j",
    (routePath) => {
      expect(() => slugFromPath(routePath)).toThrow(/route path/);
    },
  );
});

describe("judgeOverflow", () => {
  it("passes when the page is not wider than its viewport", () => {
    expect(judgeOverflow({ scrollWidth: 1024, clientWidth: 1024 })).toEqual({ overflowPx: 0, pass: true });
    expect(judgeOverflow({ scrollWidth: 1009, clientWidth: 1009 })).toEqual({ overflowPx: 0, pass: true });
  });

  it("fails and measures a horizontal overflow", () => {
    expect(judgeOverflow({ scrollWidth: 1040, clientWidth: 1024 })).toEqual({ overflowPx: 16, pass: false });
  });

  it.each([
    ["a negative width", { scrollWidth: -1, clientWidth: 1024 }],
    ["a missing width", { scrollWidth: Number.NaN, clientWidth: 1024 }],
  ])("rejects %s", (_case, box) => {
    expect(() => judgeOverflow(box)).toThrow(RangeError);
  });
});

describe("judgeFocusIndicator", () => {
  const NO_RING: FocusStyle = {
    outlineStyle: "none",
    outlineWidth: "0px",
    outlineColor: "rgb(247, 239, 226)",
    boxShadow: "none",
  };
  const style = (overrides: Partial<FocusStyle>): FocusStyle => ({ ...NO_RING, ...overrides });

  it("needs at least 2 px", () => {
    expect(MIN_FOCUS_INDICATOR_PX).toBe(2);
  });

  it("accepts a solid outline of 2 px", () => {
    const ring = style({ outlineStyle: "solid", outlineWidth: "2px", outlineColor: "rgb(255, 210, 122)" });
    expect(judgeFocusIndicator(ring)).toEqual({ outlinePx: 2, boxShadowPx: 0, visible: true });
  });

  it("rejects a 1 px outline, including Chrome's default auto ring", () => {
    expect(judgeFocusIndicator(style({ outlineStyle: "solid", outlineWidth: "1px" })).visible).toBe(false);
    expect(judgeFocusIndicator(style({ outlineStyle: "auto", outlineWidth: "1px" })).visible).toBe(false);
  });

  it("rejects an outline that is hidden or transparent (Tailwind's outline-hidden)", () => {
    expect(judgeFocusIndicator(style({ outlineStyle: "none", outlineWidth: "3px" })).outlinePx).toBe(0);
    const hidden = style({ outlineStyle: "solid", outlineWidth: "2px", outlineColor: "rgba(0, 0, 0, 0)" });
    expect(judgeFocusIndicator(hidden)).toEqual({ outlinePx: 0, boxShadowPx: 0, visible: false });
  });

  it("accepts a box-shadow ring by its spread, the widest visible layer counting", () => {
    const ring = style({ boxShadow: "rgb(255, 210, 122) 0px 0px 0px 2px, rgba(23, 19, 15, 0.85) 0px 0px 0px 4px" });
    expect(judgeFocusIndicator(ring)).toEqual({ outlinePx: 0, boxShadowPx: 4, visible: true });
    expect(judgeFocusIndicator(style({ boxShadow: "rgb(255, 210, 122) 0px 0px 0px 2px inset" })).visible).toBe(true);
  });

  it("does not count a drop shadow or a transparent ring", () => {
    expect(judgeFocusIndicator(style({ boxShadow: "rgba(0, 0, 0, 0.3) 0px 2px 6px 0px" })).visible).toBe(false);
    const transparent = ["rgba(0, 0, 0, 0)", "rgb(255 210 122 / 0)", "oklch(0.86 0.13 85 / 0%)", "transparent", "#FFD27A00"];
    for (const color of transparent) {
      expect(judgeFocusIndicator(style({ boxShadow: `${color} 0px 0px 0px 3px` })).boxShadowPx, color).toBe(0);
    }
  });

  it("refuses computed values it cannot read instead of guessing", () => {
    expect(() => judgeFocusIndicator(style({ outlineStyle: "solid", outlineWidth: "medium" }))).toThrow(/outline-width/);
    expect(() => judgeFocusIndicator(style({ boxShadow: "rgb(1, 2, 3)" }))).toThrow(/box-shadow/);
  });
});

describe("runningInfiniteAnimations", () => {
  it("lists only running animations that never end", () => {
    expect(
      runningInfiniteAnimations([
        { name: "pulse", playState: "running", infinite: true },
        { name: "fade-in", playState: "running", infinite: false },
        { name: "spin", playState: "paused", infinite: true },
        { name: "glow", playState: "finished", infinite: false },
      ]),
    ).toEqual(["pulse"]);
    expect(runningInfiniteAnimations([])).toEqual([]);
  });
});
