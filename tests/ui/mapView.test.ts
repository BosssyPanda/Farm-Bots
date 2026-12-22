/** The map's state (lib/stores/mapView.ts): flights in order, both ends, wishes during a flight, and where the map opens again. */
import { beforeEach, describe, expect, it } from "vitest";
import type { IslandId } from "@/fixtures/engine/first-pass/types";
import { useMapView } from "@/lib/stores/mapView";

const ORDER: ReadonlyArray<IslandId> = ["home-farm", "market-town", "clockwork-workshop"];
const fresh = useMapView.getInitialState();
const map = () => useMapView.getState();

beforeEach(() => {
  useMapView.setState(fresh, true);
});

describe("the map's state", () => {
  it("opens on the suggested island and flies to the next one", () => {
    map().open(ORDER, "home-farm");
    expect(map()).toMatchObject({ at: "home-farm", phase: "opening" });
    map().arrived();
    map().step(1);
    expect(map()).toMatchObject({ at: "home-farm", to: "market-town", phase: "flying", way: 1 });
    map().arrived();
    expect(map()).toMatchObject({ at: "market-town", to: null, phase: "here" });
    map().step(-1);
    expect(map()).toMatchObject({ to: "home-farm", way: -1 });
  });

  it("stays put at both ends of the order", () => {
    map().open(ORDER, "home-farm");
    map().arrived();
    map().step(-1);
    expect(map()).toMatchObject({ at: "home-farm", to: null, phase: "here" });
    map().visit("clockwork-workshop");
    map().step(1);
    expect(map()).toMatchObject({ at: "clockwork-workshop", to: null, phase: "here" });
  });

  it("keeps the latest wish of a flight and flies it after the landing", () => {
    map().open(ORDER, "home-farm");
    map().arrived();
    map().goTo("market-town");
    map().step(1);
    expect(map()).toMatchObject({ to: "market-town", wish: "clockwork-workshop" });
    map().arrived();
    expect(map()).toMatchObject({ at: "market-town", to: "clockwork-workshop", wish: null, phase: "flying" });
    map().goTo("home-farm");
    map().goTo("clockwork-workshop");
    expect(map().wish).toBeNull();
  });

  it("opens again on the island the player comes from, also after a flight that was cut short", () => {
    map().visit("market-town");
    map().open(ORDER, "home-farm");
    expect(map()).toMatchObject({ at: "market-town", phase: "opening" });
    map().arrived();
    map().step(1);
    map().open(ORDER, "home-farm");
    expect(map()).toMatchObject({ at: "clockwork-workshop", to: null, phase: "opening" });
  });

  it("enters only the island that is on show, and refuses an island it does not know", () => {
    map().open(ORDER, "home-farm");
    map().enter();
    expect(map().phase).toBe("opening");
    map().arrived();
    map().enter();
    map().step(1);
    expect(map()).toMatchObject({ phase: "entering", to: null });
    expect(() => map().goTo("observatory")).toThrow(RangeError);
    expect(() => map().open(ORDER, "observatory")).toThrow(RangeError);
  });
});
