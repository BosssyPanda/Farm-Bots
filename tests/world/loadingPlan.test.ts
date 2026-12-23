import { describe, expect, it } from "vitest";
import { FADE_MS, FLIGHT_MS, GRACE_MS, TAIL_MS, createLoadingPlan } from "@/components/world/stage/loadingPlan";

const N = 100;
const make = (reduced = false) => {
  const plan = createLoadingPlan({ reduced });
  plan.setPieces(N);
  plan.start(0);
  return plan;
};

describe("the island's loading page: when it shows", () => {
  it("never shows when the island is drawn inside the grace time (no flash), and the greeting may come at once", () => {
    const plan = make();
    plan.reach("drawn", GRACE_MS - 100);
    for (const t of [0, 100, 300, 399, 400, 600, 2000]) {
      expect(plan.view(t).visible).toBe(false);
      expect(plan.view(t).holdPose).toBe(false);
    }
    expect(plan.view(GRACE_MS - 100).islandThere).toBe(true);
  });

  it("shows from the grace time when nothing is drawn, and nothing has landed that was not really loaded", () => {
    const plan = make();
    expect(plan.view(GRACE_MS - 1).visible).toBe(false);
    expect(plan.view(GRACE_MS).visible).toBe(true);
    expect(plan.view(2500).visible).toBe(true);
    expect(plan.view(2500).landed).toBe(0);
    expect(plan.view(2500).islandThere).toBe(false);
  });
});

describe("the pieces fall in the order of their rank and only as far as what is loaded", () => {
  it("lets each step of the load release its share of the pieces, lowest rank first, never more", () => {
    const plan = make();
    plan.reach("code", 450);
    const a = plan.view(3000);
    plan.reach("canvas", 3000);
    const b = plan.view(6000);
    plan.reach("world", 6000);
    const c = plan.view(9000);
    expect(a.landed).toBeGreaterThan(0);
    expect(a.landed).toBeLessThan(b.landed);
    expect(b.landed).toBeLessThan(c.landed);
    expect(c.landed).toBeLessThan(N);
    expect(c.visible).toBe(true);
  });

  it("starts piece i no later than piece i + 1", () => {
    const plan = make();
    plan.reach("world", 500);
    for (const t of [550, 700, 900, 1500]) {
      const progress = Array.from({ length: N }, (_, i) => plan.fall(i, t));
      for (let i = 1; i < N; i += 1) expect(progress[i - 1] ?? 0).toBeGreaterThanOrEqual(progress[i] ?? 0);
    }
  });
});

describe("the end", () => {
  it("lands every piece within TAIL_MS of the drawn island, then fades 0.25 s, then flies; the card comes with the flight", () => {
    const plan = make();
    plan.reach("code", 450);
    plan.reach("drawn", 600);
    const landedBy = 600 + TAIL_MS;
    expect(plan.view(landedBy).landed).toBe(N);
    expect(plan.view(landedBy - 1).islandThere).toBe(false);
    const start = plan.view(landedBy + 1).flightAt;
    expect(start).not.toBeNull();
    expect(start).toBeLessThanOrEqual(landedBy + FADE_MS + 1);
    expect(plan.view(landedBy + FADE_MS / 2).fade).toBeGreaterThan(0);
    expect(plan.view(landedBy + FADE_MS / 2).fade).toBeLessThan(1);
    expect(plan.view(landedBy + FADE_MS + 1).visible).toBe(false);
    expect(plan.view(landedBy + FADE_MS + 1).islandThere).toBe(true);
    expect(plan.view(landedBy + FADE_MS + 1).holdPose).toBe(true);
    expect(plan.view(landedBy + FADE_MS + FLIGHT_MS + 1).holdPose).toBe(false);
  });

  it("lets the player start at most 1 s after the island is drawn", () => {
    for (const drawnAt of [GRACE_MS, 900, 4000]) {
      const plan = make();
      plan.reach("drawn", drawnAt);
      let there = -1;
      for (let t = drawnAt; t < drawnAt + 3000; t += 10) {
        if (plan.view(t).islandThere) {
          there = t;
          break;
        }
      }
      expect(there).toBeGreaterThan(0);
      expect(there - drawnAt).toBeLessThanOrEqual(1000);
    }
  });
});

describe("motion turned down", () => {
  it("shows the finished picture still, and replaces it by the live view 0.25 s after the island is drawn", () => {
    const plan = make(true);
    expect(plan.view(GRACE_MS).visible).toBe(true);
    expect(plan.view(GRACE_MS).landed).toBe(N);
    expect(plan.view(GRACE_MS).moves).toBe(false);
    plan.reach("drawn", 2000);
    expect(plan.view(2100).visible).toBe(true);
    expect(plan.view(2251).visible).toBe(false);
    expect(plan.view(2251).islandThere).toBe(true);
    expect(plan.view(2251).holdPose).toBe(false);
  });
});

describe("status line", () => {
  it("is on while the picture shows and off after", () => {
    const plan = make();
    expect(plan.view(100).status).toBeNull();
    expect(plan.view(GRACE_MS).status).toBe("loading");
    plan.reach("drawn", 1000);
    expect(plan.view(5000).status).toBeNull();
  });
});
