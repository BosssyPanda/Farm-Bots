// @vitest-environment node
import { describe, expect, it } from "vitest";
import { topicSpot } from "@/components/world/blocky/skilltree/build.mjs";
import { COVER, branchView, screenOf } from "@/components/world/blocky/skilltree/frame.mjs";
import { placeTags, type TagInput } from "@/components/screens/skills/tagLayout";
import skillTitles from "@/lib/ui/skillTitles.json";

const ISLANDS = Object.keys(skillTitles) as Array<keyof typeof skillTitles>;
const COUNTS = ISLANDS.map((id) => (skillTitles[id] as string[][]).length);
const WINDOWS: ReadonlyArray<readonly [number, number]> = [[1024, 768], [1440, 900], [1920, 1080]];

describe("the name tags (components/screens/skills/tagLayout.ts)", () => {
  it.each(WINDOWS)("at %i x %i no 2 tags overlap, every tag is inside the window and above the bottom sign, on every branch", (width, height) => {
    const aspect = width / height;
    ISLANDS.forEach((id, i) => {
      const n = COUNTS[i] ?? 0;
      const view = branchView(i, COUNTS, aspect, height);
      const first = topicSpot(i, n, 0).at;
      const a = screenOf(view, aspect, first);
      const b = screenOf(view, aspect, [first[0] + view.right[0], first[1], first[2] + view.right[2]]);
      const blockPx = Math.abs(b.x - a.x) * width;
      const inputs: TagInput[] = (skillTitles[id] as string[][]).map(([, title], k) => {
        const s = screenOf(view, aspect, topicSpot(i, n, k).at);
        return { k, title: title ?? "", x: s.x * width, y: s.y * height, half: 2.7 * blockPx };
      });
      const placed = placeTags(inputs, width);
      expect(placed).toHaveLength(n);
      placed.forEach((tag, p) => {
        expect(tag.left, `${id} tag ${tag.k} left`).toBeGreaterThanOrEqual(0);
        expect(tag.left + tag.width, `${id} tag ${tag.k} right`).toBeLessThanOrEqual(width);
        expect(tag.top + tag.height, `${id} tag ${tag.k} bottom`).toBeLessThan(height - COVER.bottom + 30);
        for (const other of placed.slice(p + 1)) {
          const apart = tag.left + tag.width <= other.left || other.left + other.width <= tag.left || tag.top + tag.height <= other.top || other.top + other.height <= tag.top;
          expect(apart, `${id}: tags ${tag.k} and ${other.k} overlap`).toBe(true);
        }
      });
    });
  });
});
