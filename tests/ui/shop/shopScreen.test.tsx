import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ShopScreen } from "@/components/screens/shop/ShopScreen";
import { createLiveKit } from "@/lib/ui/run/liveKit";
import { RunKitContext } from "@/lib/ui/run/runKitContext";
import { createMemoryStore } from "@/lib/save/storage";
import type { RunKit } from "@/lib/ui/run/runKit";
import type { ReactElement, ReactNode } from "react";

vi.mock("next/font/local", () => ({ default: (options: { readonly variable?: string }) => ({ className: "nf", variable: options.variable ?? "v", style: { fontFamily: "x" } }) }));

// The farm's places load with the shop (three.js, slow to import in the first test).
vi.setConfig({ testTimeout: 30_000 });

let kit: RunKit;
const wrap = (children: ReactNode): ReactElement => <RunKitContext.Provider value={() => kit}>{children}</RunKitContext.Provider>;

function giveCoins(count: number, lifetime = count): void {
  kit.saveStore.update((save) => ({ ...save, coins: { ...save.coins, count, lifetime } }));
}
const coins = (): number => kit.saveStore.getSnapshot().save?.coins.count ?? -1;

beforeEach(() => {
  kit = createLiveKit({ kv: createMemoryStore(), fetch: async () => new Response("{}") });
  window.localStorage.clear();
});
afterEach(() => vi.useRealTimers());

const card = (id: string): HTMLElement => document.querySelector(`[data-good="${id}"]`) as HTMLElement;
const action = (): HTMLElement => document.querySelector("[data-kit-part='shopAction']") as HTMLElement;

describe("the shop screen", () => {
  it("shows 6 cards a page, the missing coins in grey words, and the sign of what Bossy tries on", () => {
    giveCoins(270);
    render(wrap(<ShopScreen />));
    expect(document.querySelectorAll("[data-good]")).toHaveLength(6);
    fireEvent.click(card("rain-slicker"));
    expect(screen.getByText("Trying on: Rain Slicker")).toBeTruthy();
    expect(screen.getAllByText("30 more coins").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Panda skins 16" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Farm decorations 18" })).toBeTruthy();
    expect(action().textContent).toBe("Buy Rain Slicker · 300");
    expect(action()).toBeDisabled();
  });

  it("buys a skin with one press, wears it, and a double click never buys twice", () => {
    giveCoins(1000);
    render(wrap(<ShopScreen />));
    fireEvent.click(card("straw-hat"));
    fireEvent.click(action());
    fireEvent.click(action());
    expect(coins()).toBe(850);
    expect(kit.saveStore.getSnapshot().save?.cosmetics.equipped).toBe("straw-hat");
    expect(action().textContent).toBe("Wearing");
  });

  it("turns the page with the buttons and with Page Down and Page Up", () => {
    render(wrap(<ShopScreen />));
    expect(screen.getByText("1 of 3")).toBeTruthy();
    fireEvent.keyDown(card("foreman-classic"), { key: "PageDown" });
    expect(screen.getByText("2 of 3")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText("3 of 3")).toBeTruthy();
    fireEvent.keyDown(document.querySelector("[data-kit-part='shopGrid']") as HTMLElement, { key: "PageUp" });
    expect(screen.getByText("2 of 3")).toBeTruthy();
  });

  it("shows a silhouette and 'Opens with Harbor Warehouse' for a closed island, and cannot buy it", () => {
    giveCoins(5000);
    render(wrap(<ShopScreen />));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(card("dock-captain"));
    expect(card("dock-captain").getAttribute("data-closed")).toBe("true");
    expect(card("dock-captain").textContent).toContain("Opens with Harbor Warehouse");
    expect(action()).toBeNull();
  });

  it("buys a decoration, offers the free places, puts it down, and takes it away again", async () => {
    giveCoins(500);
    render(wrap(<ShopScreen />));
    fireEvent.click(screen.getByRole("button", { name: "Farm decorations 18" }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(card("scarecrow"));
    await waitFor(() => expect(action()).not.toBeDisabled(), { timeout: 15_000 });
    fireEvent.click(action());
    expect(document.querySelector("[data-kit-part='placeLayer']")).toBeTruthy();
    expect(document.querySelector("[data-folded='true']")).toBeTruthy();
    fireEvent.click(await screen.findByRole("button", { name: "Free place 3" }));
    expect(kit.saveStore.getSnapshot().save?.cosmetics.placed.map((piece) => piece.slot)).toEqual([2]);
    fireEvent.click(screen.getByRole("button", { name: "Turn" }));
    expect(kit.saveStore.getSnapshot().save?.cosmetics.placed[0]?.rotation).toBe(1);
    fireEvent.click(screen.getByRole("button", { name: "Take away" }));
    expect(kit.saveStore.getSnapshot().save?.cosmetics.placed).toHaveLength(0);
    expect(kit.saveStore.getSnapshot().save?.cosmetics.decorations.scarecrow).toBe(1);
  });

  it("a gift from the album stands first among the decorations, has no price, and is put down once", async () => {
    giveCoins(500);
    kit.saveStore.update((save) => ({ ...save, cosmetics: { ...save.cosmetics, setRewards: ["golden-scarecrow"] } }));
    render(wrap(<ShopScreen />));
    fireEvent.click(screen.getByRole("button", { name: "Farm decorations 19" }));
    expect(document.querySelector("[data-good]")?.getAttribute("data-good")).toBe("golden-scarecrow");
    expect(card("golden-scarecrow").textContent).toContain("Owned");
    expect(action().textContent).toBe("Put it on your farm");
    fireEvent.click(action());
    fireEvent.click(await screen.findByRole("button", { name: "Free place 3" }));
    expect(kit.saveStore.getSnapshot().save?.cosmetics.placed.map((piece) => piece.item)).toEqual(["golden-scarecrow"]);
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(action().textContent).toBe("Owned");
    expect(action()).toBeDisabled();
    expect(coins()).toBe(500);
  });

  it("the album's button starts placing at once; a thing the player does not own starts nothing", () => {
    window.history.replaceState(null, "", "/shop?place=golden-scarecrow");
    const { unmount } = render(wrap(<ShopScreen />));
    expect(document.querySelector("[data-kit-part='placeLayer']")).toBeNull();
    unmount();
    kit.saveStore.update((save) => ({ ...save, cosmetics: { ...save.cosmetics, setRewards: ["golden-scarecrow"] } }));
    render(wrap(<ShopScreen />));
    expect(document.querySelector("[data-kit-part='placeLayer']")).toBeTruthy();
    window.history.replaceState(null, "", "/");
  });
});
