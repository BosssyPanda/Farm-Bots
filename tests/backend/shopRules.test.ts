// @vitest-environment node
// The shop's rules on the save (lib/game/shop.ts): buying, not enough coins, wearing, placing, taking away, a closed island.
import { describe, expect, it } from "vitest";
import { DECORATIONS, SKINS } from "@/content/economy/shop";
import { buyGood, coinsShort, fitsPlace, freeSlots, freeSlotsFor, putOnFarm, takeAway, turnPlaced, unplacedCopies, wear, wornSkin } from "@/lib/game/shop";
import { createEmptySave } from "@/lib/save/schema";
import type { Save } from "@/lib/save/types";

const NOW = 1_800_000_000_000;
const withCoins = (count: number, islands: readonly string[] = ["home-farm"]): Save => {
  const base = createEmptySave("shop", NOW);
  return { ...base, coins: { ...base.coins, count, lifetime: count }, unlocks: { ...base.unlocks, islands: [...islands] } };
};

describe("the shop's goods", () => {
  it("lists 16 skins and 18 decorations with the plan's prices", () => {
    expect(SKINS).toHaveLength(16);
    expect(DECORATIONS).toHaveLength(18);
    expect(SKINS.map((skin) => skin.price)).toEqual([0, 150, 250, 300, 450, 500, 600, 700, 800, 900, 1000, 1200, 1400, 2000, 1800, 2400]);
    expect(DECORATIONS.reduce((sum, item) => sum + item.price, 0)).toBe(40 + 60 + 110 + 90 + 140 + 150 + 120 + 180 + 200 + 220 + 260 + 250 + 300 + 350 + 400 + 500 + 600 + 900);
  });
});

describe("buying", () => {
  it("takes the coins, owns the skin and wears it at once", () => {
    const bought = buyGood(withCoins(400), "skin", "rain-slicker", NOW);
    expect(bought.ok).toBe(true);
    if (!bought.ok) return;
    expect(bought.value.coins.count).toBe(100);
    expect(bought.value.cosmetics.skins).toEqual(["rain-slicker"]);
    expect(wornSkin(bought.value)).toBe("rain-slicker");
  });

  it("refuses without enough coins and changes nothing; says how many are missing", () => {
    const save = withCoins(270);
    expect(buyGood(save, "skin", "rain-slicker", NOW).ok).toBe(false);
    expect(coinsShort(save, 300)).toBe(30);
    expect(coinsShort(save, 100)).toBe(0);
  });

  it("never buys a skin twice (a double click)", () => {
    const once = buyGood(withCoins(1000), "skin", "straw-hat", NOW);
    if (!once.ok) throw new Error("first buy failed");
    const twice = buyGood(once.value, "skin", "straw-hat", NOW);
    expect(twice.ok).toBe(false);
    expect(once.value.coins.count).toBe(850);
  });

  it("buys decoration copies one by one at their price", () => {
    let save = withCoins(300);
    for (let i = 0; i < 2; i += 1) {
      const next = buyGood(save, "decoration", "hay-bale-stack", NOW);
      if (!next.ok) throw new Error("buy failed");
      save = next.value;
    }
    expect(save.cosmetics.decorations["hay-bale-stack"]).toBe(2);
    expect(save.coins.count).toBe(120);
  });

  it("keeps the goods of a closed island out of reach, and opens them with the island", () => {
    expect(buyGood(withCoins(5000), "skin", "dock-captain", NOW).ok).toBe(false);
    expect(buyGood(withCoins(5000, ["home-farm", "harbor-warehouse"]), "skin", "dock-captain", NOW).ok).toBe(true);
  });

  it("sells nothing that is not on the shelf", () => {
    expect(buyGood(withCoins(5000), "skin", "golden-scarecrow", NOW).ok).toBe(false);
    expect(buyGood(withCoins(5000), "decoration", "wardrobe-mirror", NOW).ok).toBe(false);
  });
});

describe("wearing", () => {
  it("wears an owned skin, the foreman's own look again, and refuses one that is not owned", () => {
    const bought = buyGood(withCoins(1000), "skin", "overalls", NOW);
    if (!bought.ok) throw new Error("buy failed");
    expect(wear(bought.value, "foreman-classic", NOW).ok && wornSkin((wear(bought.value, "foreman-classic", NOW) as { value: Save }).value)).toBe("foreman-classic");
    expect(wear(bought.value, "mechanic", NOW).ok).toBe(false);
  });
});

describe("placing, turning and taking away", () => {
  const owned = (): Save => {
    const bought = buyGood(withCoins(500), "decoration", "scarecrow", NOW);
    if (!bought.ok) throw new Error("buy failed");
    return bought.value;
  };

  it("puts an owned copy in a free place and fills that place", () => {
    const save = owned();
    expect(freeSlots(save)).toHaveLength(12);
    expect(unplacedCopies(save, "scarecrow")).toBe(1);
    const placed = putOnFarm(save, "scarecrow", 3, NOW);
    if (!placed.ok) throw new Error("place failed");
    expect(unplacedCopies(placed.value, "scarecrow")).toBe(0);
    expect(freeSlots(placed.value)).not.toContain(3);
    expect(putOnFarm(placed.value, "scarecrow", 4, NOW).ok).toBe(false);
  });

  it("refuses a taken place and an item that is not owned", () => {
    const placed = putOnFarm(owned(), "scarecrow", 0, NOW);
    if (!placed.ok) throw new Error("place failed");
    expect(putOnFarm(placed.value, "bird-bath", 1, NOW).ok).toBe(false);
  });

  it("turns a placed item a quarter and takes it away, the copy staying owned", () => {
    const placed = putOnFarm(owned(), "scarecrow", 2, NOW);
    if (!placed.ok) throw new Error("place failed");
    const turned = turnPlaced(placed.value, 2, NOW);
    if (!turned.ok) throw new Error("turn failed");
    expect(turned.value.cosmetics.placed[0]?.rotation).toBe(1);
    const gone = takeAway(turned.value, 2, NOW);
    if (!gone.ok) throw new Error("take away failed");
    expect(gone.value.cosmetics.placed).toHaveLength(0);
    expect(unplacedCopies(gone.value, "scarecrow")).toBe(1);
    expect(takeAway(gone.value, 2, NOW).ok).toBe(false);
  });
});

describe("a decoration needs a place it fits on", () => {
  const big = { slot: 0, w: 6, d: 4 };
  const small = { slot: 1, w: 2, d: 2 };

  it("fits a footprint on a place, a quarter turn allowed", () => {
    expect(fitsPlace({ w: 4, d: 1 }, big)).toBe(true);
    expect(fitsPlace({ w: 4, d: 1 }, { slot: 2, w: 1, d: 4 })).toBe(true);
    expect(fitsPlace({ w: 5, d: 4 }, big)).toBe(true);
    expect(fitsPlace({ w: 4, d: 4 }, { slot: 3, w: 3, d: 3 })).toBe(false);
    expect(fitsPlace({ w: 3, d: 3 }, small)).toBe(false);
  });

  it("refuses before spending when no free place fits, and spends nothing", () => {
    const save = withCoins(2000);
    const tooSmall = buyGood(save, "decoration", "picnic-blanket", NOW, [small]);
    expect(tooSmall.ok).toBe(false);
    expect(save.coins.count).toBe(2000);
    expect(buyGood(save, "decoration", "picnic-blanket", NOW, [big]).ok).toBe(true);
  });

  it("refuses when every place is taken, unless the player holds a copy that is not placed yet", () => {
    let save = withCoins(2000);
    const first = buyGood(save, "decoration", "scarecrow", NOW, [big]);
    if (!first.ok) throw new Error("buy failed");
    const placed = putOnFarm(first.value, "scarecrow", 0, NOW);
    if (!placed.ok) throw new Error("place failed");
    save = placed.value;
    expect(freeSlotsFor(save, "scarecrow", [big])).toEqual([]);
    expect(buyGood(save, "decoration", "scarecrow", NOW, [big]).ok).toBe(false);
    const held = buyGood(withCoins(2000), "decoration", "scarecrow", NOW);
    if (!held.ok) throw new Error("buy failed");
    expect(buyGood(held.value, "decoration", "scarecrow", NOW, [{ slot: 0, w: 1, d: 1 }]).ok).toBe(true);
  });

  it("never offers a hidden place", () => {
    const places = [{ slot: 0, w: 6, d: 4, hidden: true }, { slot: 1, w: 6, d: 4 }];
    expect(freeSlotsFor(withCoins(0), "scarecrow", places)).toEqual([1]);
    expect(freeSlotsFor(withCoins(0), "scarecrow", [places[0]!])).toEqual([]);
  });

  it("every decoration has at least 3 places on the first island (the 12 that are open from the start)", async () => {
    const { PLACES } = await import("@/components/world/blocky/decor/index.mjs");
    const open = (PLACES as readonly { slot: number; w: number; d: number }[]).filter((place) => place.slot < 12);
    const counts = DECORATIONS.map((item) => [item.id, open.filter((place) => fitsPlace(item.footprint, place)).length] as const);
    expect(counts.filter(([, count]) => count < 3)).toEqual([]);
  });
});
