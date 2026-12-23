// "How it works" on the farm's clipboard: which pages open, how a click on the field finds its page, and the page itself.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FarmGuide } from "@/components/screens/farm/FarmGuide";
import { farmIdOf, openPagesOf, pageOfFarmId, stillClosed, type GuidePage } from "@/lib/ui/farmGuide";

vi.mock("next/font/local", () => ({ default: (options: { readonly variable?: string }) => ({ className: "nf", variable: options.variable ?? "v", style: { fontFamily: "x" } }) }));

afterEach(cleanup);

const page = (over: Partial<GuidePage>): GuidePage => ({
  id: "crop:wheat", kind: "crop", name: "Wheat", unlockId: null, opens: null, rule: "A rule.", more: [], paysLine: "Pays 2 coins · grows in 4 steps", before: null,
  program: { wrapper: "strategy-body", files: [{ name: "Strategy.java", lines: ["drone.plant(Crop.WHEAT);", "drone.harvest();"] }] },
  words: [{ word: "Crop.WHEAT", say: "The crop wheat." }], ...over,
});
const ALL: readonly GuidePage[] = [
  page({ id: "your-field", kind: "intro", name: "Your field", paysLine: "", program: null, words: [] }),
  page({}),
  page({ id: "crop:corn", name: "Corn", unlockId: "crop:corn" }),
  page({ id: "machine:price-ledger", kind: "machine", name: "Price Board", unlockId: "machine:price-ledger" }),
  page({ id: "machine:assembly-bench", kind: "machine", name: "Tractor Bench", unlockId: "machine:assembly-bench" }),
];

describe("which pages open", () => {
  it("shows the first pages, wheat and what the unlock ids open; counts the rest as closed", () => {
    expect(openPagesOf(ALL, []).map((p) => p.name)).toEqual(["Your field", "Wheat"]);
    expect(openPagesOf(ALL, ["crop:corn", "machine:assembly-bench"]).map((p) => p.name)).toEqual(["Your field", "Wheat", "Corn", "Tractor Bench"]);
    expect(stillClosed(ALL, ["crop:corn"])).toBe(2);
  });
  it("finds the page of a crop or machine clicked on the field, machines by their farm id", () => {
    expect(farmIdOf(ALL[1]!)).toBe("WHEAT");
    expect(farmIdOf(ALL[2]!)).toBe("CORN");
    expect(farmIdOf(ALL[3]!)).toBe("price-board");
    expect(pageOfFarmId(ALL, "price-board")?.name).toBe("Price Board");
    expect(pageOfFarmId(ALL, "tractor-bench")?.name).toBe("Tractor Bench");
    expect(pageOfFarmId(ALL, "CORN")?.name).toBe("Corn");
    expect(pageOfFarmId(ALL, "MELON")).toBeUndefined();
  });
});

describe("the guide", () => {
  const show = (open: string, fresh: string[] = [], onOpen: (id: string) => void = () => undefined) =>
    render(<FarmGuide pages={openPagesOf(ALL, ["crop:corn"])} openId={open} onOpen={onOpen} fresh={new Set(fresh)} closed={2} />);

  it("shows the open page: name, what it pays, the rule, the program and the new words, with no copy button", () => {
    show("crop:wheat");
    expect(screen.getByRole("heading", { name: "Wheat" })).toBeTruthy();
    expect(screen.getByText("Pays 2 coins · grows in 4 steps")).toBeTruthy();
    expect(screen.getByText("A rule.")).toBeTruthy();
    expect(document.querySelector("pre")?.textContent).toBe("drone.plant(Crop.WHEAT);\ndrone.harvest();");
    expect(screen.getByText("The crop wheat.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /copy/i })).toBeNull();
    expect(screen.getByText("2 more crops and machines open with the lesson challenges.")).toBeTruthy();
  });
  it("marks a page that has just opened as New, and opens a page by its button", () => {
    const opened: string[] = [];
    show("crop:wheat", ["crop:corn"], (id) => opened.push(id));
    expect(screen.getByText("New")).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Corn" }));
    expect(opened).toEqual(["crop:corn"]);
  });
});
