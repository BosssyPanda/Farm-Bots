// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Save } from "@/lib/save/types";
import { createEmptySave } from "@/lib/save/schema";
import { VISITED_KEY, openPlaces, readVisited } from "@/lib/ui/signpost";
import { Signpost } from "@/components/screens/map/Signpost";

let save: Save;
vi.mock("@/lib/ui/saveHooks", () => ({ useSaveProgress: () => ({ save, registry: {} }) }));

const passed = (base: Save, id: string): Save => ({ ...base, progress: { ...base.progress, objectives: { ...base.progress.objectives, [id]: { ...base.progress.objectives[id], status: "passed" } as never } } });
const earned = (base: Save, coins: number): Save => ({ ...base, coins: { ...base.coins, count: coins, lifetime: coins } });

beforeEach(() => {
  save = createEmptySave("save-1", 1);
  window.localStorage.clear();
});
afterEach(cleanup);

describe("the boards of the signpost", () => {
  it("a new player sees no post", () => {
    expect(openPlaces(save)).toEqual([]);
    const { container } = render(<Signpost />);
    expect(container.firstChild).toBeNull();
  });

  it("My farm hangs there after First Sprout, Shop with the first coins, in the post's order", () => {
    save = passed(save, "first-sprout");
    expect(openPlaces(save).map((place) => place.name)).toEqual(["My farm"]);
    save = earned(save, 25);
    expect(openPlaces(save).map((place) => place.name)).toEqual(["My farm", "Shop"]);
    render(<Signpost />);
    expect(screen.getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["My farm", "/farm"],
      ["Shop", "/shop"],
    ]);
  });

  it("the skill map comes 1 challenge after the farm, never together with it", () => {
    save = passed(passed(save, "first-sprout"), "store-the-reading");
    expect(openPlaces(save).map((place) => place.name)).toEqual(["My farm", "Skill map"]);
  });

  it("the Java words come with the third passed challenge", () => {
    save = passed(passed(passed(save, "first-sprout"), "store-the-reading"), "split-the-harvest");
    expect(openPlaces(save).map((place) => place.name)).toEqual(["My farm", "Skill map", "Java words"]);
  });

  it("Collections comes with the second kind of crop, never together with the shop", () => {
    save = passed(earned(save, 27), "first-sprout");
    save = { ...save, coins: { ...save.coins, firstHarvest: { WHEAT: 1 } as never } };
    expect(openPlaces(save).map((place) => place.name)).toEqual(["My farm", "Shop"]);
    save = { ...save, coins: { ...save.coins, firstHarvest: { WHEAT: 1, CORN: 2 } as never } };
    expect(openPlaces(save).map((place) => place.name)).toEqual(["My farm", "Shop", "Collections"]);
  });

  it("the shop stays on the post when every coin is spent", () => {
    save = { ...earned(save, 25), coins: { ...earned(save, 25).coins, count: 0 } };
    expect(openPlaces(save).map((place) => place.id)).toEqual(["shop"]);
  });

  it("a board glows until its first press, also after a reload", () => {
    save = passed(save, "first-sprout");
    render(<Signpost />);
    const board = screen.getByRole("link", { name: "My farm" });
    expect(board.getAttribute("data-new")).toBe("true");
    act(() => {
      fireEvent.click(board);
    });
    expect(screen.getByRole("link", { name: "My farm" }).getAttribute("data-new")).toBeNull();
    expect(readVisited(window.localStorage.getItem(VISITED_KEY))).toEqual(["farm"]);
    cleanup();
    render(<Signpost />);
    expect(screen.getByRole("link", { name: "My farm" }).getAttribute("data-new")).toBeNull();
  });

  it("a broken note in the browser's storage counts as nothing visited", () => {
    expect(readVisited("{")).toEqual([]);
    expect(readVisited('{"a":1}')).toEqual([]);
    expect(readVisited('["farm",3]')).toEqual(["farm"]);
  });
});
