// @vitest-environment node
import { describe, expect, it } from "vitest";
import { albumLayout, pageView, screenOf } from "@/components/world/blocky/album/layout.mjs";
import catalog from "@/lib/content/catalog.generated.json";
import { ALBUM_PAGES, albumShelves, openGift, tabCount } from "@/lib/ui/album";
import opens from "@/lib/ui/albumOpens.json";
import { freshSave } from "./lib/runFixtures";

describe("the album's shelves (lib/ui/album.ts)", () => {
  it("has 5 pages with 10 crops, 9 machines, 16 skins, 18 decorations and the badges", () => {
    const shelves = albumShelves(freshSave());
    expect(shelves.map((shelf) => shelf.page)).toEqual([...ALBUM_PAGES]);
    expect(shelves.slice(0, 4).map((shelf) => shelf.items.length)).toEqual([10, 9, 16, 18]);
    expect(shelves[4]?.items.length).toBeGreaterThanOrEqual(13);
  });

  it("starts with Wheat and the Foreman Classic skin found and nothing else", () => {
    const shelves = albumShelves(freshSave());
    expect(shelves[0]?.items.filter((entry) => entry.found).map((entry) => entry.id)).toEqual(["wheat"]);
    expect(shelves[2]?.items.filter((entry) => entry.found).map((entry) => entry.id)).toEqual(["foreman-classic"]);
    expect(shelves.every((shelf) => !shelf.full)).toBe(true);
    expect(tabCount(shelves[0] as never)).toBe("1 of 10");
  });

  it("finds a crop from its unlock, a skin and a decoration from what the player owns, and names the challenge a crop opens with", () => {
    const base = freshSave();
    const save = { ...base, unlocks: { ...base.unlocks, ids: ["crop:corn"] }, cosmetics: { ...base.cosmetics, skins: ["straw-hat"], decorations: { scarecrow: 1 } } };
    const shelves = albumShelves(save);
    expect(shelves[0]?.items.find((entry) => entry.id === "corn")?.found).toBe(true);
    expect(shelves[0]?.items.find((entry) => entry.id === "carrot")?.opens).toBe("Opens with the challenge Classify the Moisture");
    expect(shelves[2]?.items.find((entry) => entry.id === "straw-hat")?.found).toBe(true);
    expect(shelves[3]?.items.find((entry) => entry.id === "scarecrow")?.found).toBe(true);
    // the shop names skins and decorations, so the album does too, even before they are found
    expect(shelves[2]?.items.every((entry) => entry.named)).toBe(true);
    expect(shelves[0]?.items.some((entry) => entry.named)).toBe(false);
  });

  it("names the challenge the content names, for every crop and machine", () => {
    expect(opens).toEqual(Object.fromEntries(catalog.farmUnlocks.map((entry) => [entry.id, entry.challenge])));
  });

  it("opens a full shelf's gift once and records it in the album and the set rewards", () => {
    const base = freshSave();
    const ids = ["wheat", "corn", "carrot", "pumpkin", "sunflower", "berry", "petal", "melon", "clover", "gourd"].filter((id) => id !== "wheat").map((id) => `crop:${id}`);
    const save = { ...base, unlocks: { ...base.unlocks, ids } };
    const shelves = albumShelves(save);
    expect(shelves[0]?.full).toBe(true);
    expect(openGift(save, "machines", shelves, 1)).toBe(save);
    const once = openGift(save, "crops", shelves, 1000);
    expect(once.album.sets).toContain("crops");
    expect(once.cosmetics.setRewards).toContain("golden-scarecrow");
    expect(albumShelves(once)[0]?.gift.opened).toBe(true);
    expect(openGift(once, "crops", albumShelves(once), 2000)).toBe(once);
  });
});

describe("the rack's layout (components/world/blocky/album/layout.mjs)", () => {
  const pages = [
    { page: "crops", ids: Array.from({ length: 10 }, (_, i) => `c${i}`) },
    { page: "machines", ids: ["seed-hopper", "sprinkler", "row-cart", "packing-press", "bin-silo", "price-board", "sorting-shelf", "crate-stacker", "tractor-bench"] },
    { page: "skins", ids: Array.from({ length: 16 }, (_, i) => `s${i}`) },
    { page: "decorations", ids: Array.from({ length: 18 }, (_, i) => `d${i}`) },
    { page: "badges", ids: Array.from({ length: 13 }, (_, i) => `b${i}`) },
  ];

  it("puts every thing at least 90 px wide at 1440 x 900, inside the window, on its own spot", () => {
    const layouts = albumLayout(pages);
    layouts.forEach((layout) => {
      const view = pageView(layout, 1.6);
      const seen = new Set<string>();
      for (const row of layout.rows) {
        for (const place of row.items) {
          const a = screenOf(view, 1.6, [place.x - place.width / 2, place.y, 0.1]);
          const b = screenOf(view, 1.6, [place.x + place.width / 2, place.y, 0.1]);
          expect((b.x - a.x) * 1440, `${layout.page} ${place.id}`).toBeGreaterThanOrEqual(90);
          expect(a.x, `${layout.page} ${place.id} left`).toBeGreaterThan(0.25);
          expect(b.x, `${layout.page} ${place.id} right`).toBeLessThan(0.9);
          expect(seen.has(`${place.x},${place.y}`)).toBe(false);
          seen.add(`${place.x},${place.y}`);
        }
      }
    });
  });

  it("stacks the pages from the floor up without touching", () => {
    const layouts = albumLayout(pages);
    layouts.forEach((layout, i) => {
      expect(layout.top).toBeGreaterThan(layout.base);
      if (i > 0) expect(layout.base).toBeGreaterThan(layouts[i - 1]?.top ?? 0);
    });
  });
});
