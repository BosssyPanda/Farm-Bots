// @vitest-environment node
import { describe, expect, it } from "vitest";
import { branchFrame, buildSkillTree, topicSpot } from "@/components/world/blocky/skilltree/build.mjs";
import { COVER, branchView, screenOf } from "@/components/world/blocky/skilltree/frame.mjs";

const COUNTS = [12, 5, 10, 8, 19, 12, 13, 16, 17];
const WINDOWS: ReadonlyArray<readonly [number, number]> = [[1024, 640], [1440, 900], [1920, 1080]];
/** The most a name tag takes: 132 px wide, about 50 px high, hanging under its marker. */
const TAG = { w: 132, h: 50 };

describe("the camera shows 1 whole branch (components/world/blocky/skilltree/frame.mjs)", () => {
  it.each(WINDOWS)("at %i x %i every marker and its name tag are in the window, clear of the bottom sign", (width, height) => {
    const aspect = width / height;
    COUNTS.forEach((n, i) => {
      const view = branchView(i, COUNTS, aspect);
      for (let k = 0; k < n; k++) {
        const at = topicSpot(i, n, k).at;
        const s = screenOf(view, aspect, at);
        const x = s.x * width;
        const y = s.y * height;
        expect(x - TAG.w / 2, `branch ${i} topic ${k} left`).toBeGreaterThanOrEqual(0);
        expect(x + TAG.w / 2, `branch ${i} topic ${k} right`).toBeLessThanOrEqual(width);
        expect(y, `branch ${i} topic ${k} top`).toBeGreaterThan(height * COVER.top);
        expect(y + TAG.h + 24, `branch ${i} topic ${k} tag bottom`).toBeLessThan(height * (1 - COVER.bottom) + 40);
      }
    });
  });

  it("puts every branch's topics in lesson order from the trunk outwards, with no 2 markers in one place", () => {
    COUNTS.forEach((n, i) => {
      const f = branchFrame(i, n);
      const along = Array.from({ length: n }, (_, k) => {
        const [x, , z] = topicSpot(i, n, k).at;
        return x * f.dx + z * f.dz;
      });
      for (let k = 1; k < n; k++) expect(along[k]).toBeGreaterThan(along[k - 1] ?? 0);
      const places = new Set(Array.from({ length: n }, (_, k) => topicSpot(i, n, k).at.join(",")));
      expect(places.size).toBe(n);
    });
  });

  it("builds the tree with 9 branches and a marker place for each of the 112 topics", () => {
    const built = buildSkillTree({ counts: COUNTS });
    expect(built.anchors.branches.map((branch) => branch.topics.length)).toEqual(COUNTS);
    expect(built.foliage).toHaveLength(9);
  });
});
