// @vitest-environment node
import { describe, expect, it } from "vitest";
import { DEFAULT_DEV_VIEW, MAP_VIEW, devViewValue, parseDevView } from "@/components/world/dev/devView";
import { ISLAND_IDS } from "@/components/world/islands/registry";

describe("/dev/world ?island= deep links", () => {
  it("opens the first island in unlock order when the parameter is absent", () => {
    expect(parseDevView(null)).toEqual(DEFAULT_DEV_VIEW);
    expect(DEFAULT_DEV_VIEW).toEqual({ kind: "island", id: "home-farm" });
  });

  it("reads every island id and the map", () => {
    for (const id of ISLAND_IDS) expect(parseDevView(id)).toEqual({ kind: "island", id });
    expect(parseDevView(MAP_VIEW)).toEqual({ kind: "map" });
    expect(MAP_VIEW).toBe("map");
  });

  it("reports anything else as unknown instead of falling back to an island", () => {
    expect(parseDevView("atlantis")).toEqual({ kind: "unknown", value: "atlantis" });
    expect(parseDevView("")).toEqual({ kind: "unknown", value: "" });
    expect(parseDevView("Home-Farm")).toEqual({ kind: "unknown", value: "Home-Farm" });
  });

  it("writes the parameter value back", () => {
    expect(devViewValue({ kind: "island", id: "observatory" })).toBe("observatory");
    expect(devViewValue({ kind: "map" })).toBe("map");
  });
});
