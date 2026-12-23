// @vitest-environment node
// Which objective ids the run API runs (lib/runner/availability.ts, M1 step 8) and the release lock in the generated
// catalog (content/islands/*/island.json "live").
import { describe, expect, it } from "vitest";
import catalog from "@/lib/content/catalog.generated.json";
import { type AvailabilityCatalog, objectiveAvailability } from "@/lib/runner/availability";

const small: AvailabilityCatalog = {
  islands: [
    { id: "home-farm", name: "Home Farm", live: true },
    { id: "market-town", name: "Market Town", live: false },
  ],
  objectives: [
    { id: "first-sprout", island: "home-farm" },
    { id: "count-stalls", island: "market-town" },
  ],
  steps: [
    { id: "B2.3.1/tweak", island: "home-farm" },
    { id: "B2.1.1/write", island: "market-town" },
  ],
};

describe("objectiveAvailability", () => {
  it("a farm run is open on the objective id farm only, on production too", () => {
    for (const env of [{}, { VERCEL_ENV: "production" }]) {
      expect(objectiveAvailability("farm", "farm", small, env)).toEqual({ kind: "open" });
      expect(objectiveAvailability("free-plot", "farm", small, env).kind).toBe("unknown");
      expect(objectiveAvailability("first-sprout", "farm", small, env).kind).toBe("unknown");
    }
  });

  it("free-plot is always open (run, debug), on production too; a drill has no free plot", () => {
    for (const env of [{}, { VERCEL_ENV: "production" }]) {
      expect(objectiveAvailability("free-plot", "run", small, env)).toEqual({ kind: "open" });
      expect(objectiveAvailability("free-plot", "debug", small, env)).toEqual({ kind: "open" });
      expect(objectiveAvailability("free-plot", "drill", small, env).kind).toBe("unknown");
    }
  });

  it("an id that is neither registered nor free-plot is unknown, with the exact message, in every mode and environment", () => {
    for (const mode of ["run", "debug"] as const) {
      for (const env of [{}, { VERCEL_ENV: "production" }, { VERCEL_ENV: "preview" }]) {
        expect(objectiveAvailability("x", mode, small, env)).toEqual({
          kind: "unknown",
          message: 'objectiveId "x" is neither a registered objective nor free-plot.',
        });
      }
    }
  });

  it("a drill runs only a registered step: an unknown step, an objective id and a step id in run mode are unknown", () => {
    for (const env of [{}, { VERCEL_ENV: "production" }]) {
      expect(objectiveAvailability("Z9.9/tweak", "drill", small, env)).toEqual({
        kind: "unknown",
        message: 'objectiveId "Z9.9/tweak" is not a registered step: a drill runs only a lesson step.',
      });
      expect(objectiveAvailability("first-sprout", "drill", small, env).kind).toBe("unknown");
      expect(objectiveAvailability("B2.3.1/tweak", "run", small, env).kind).toBe("unknown");
      expect(objectiveAvailability("B2.3.1/tweak", "debug", small, env).kind).toBe("unknown");
    }
  });

  it("a step is open everywhere except production, and there only when its island is live", () => {
    for (const env of [{}, { VERCEL_ENV: "development" }, { VERCEL_ENV: "preview" }]) {
      expect(objectiveAvailability("B2.1.1/write", "drill", small, env)).toEqual({ kind: "open" });
    }
    const production = { VERCEL_ENV: "production" };
    expect(objectiveAvailability("B2.3.1/tweak", "drill", small, production)).toEqual({ kind: "open" });
    expect(objectiveAvailability("B2.1.1/write", "drill", small, production)).toEqual({
      kind: "locked",
      islandName: "Market Town",
      message: "Market Town is coming soon: its steps cannot run yet.",
    });
    const orphan: AvailabilityCatalog = { ...small, steps: [{ id: "A1.1.1/write", island: "nowhere" }] };
    expect(objectiveAvailability("A1.1.1/write", "drill", orphan, production).kind).toBe("locked");
  });

  it("a registered objective is open everywhere except production, and there only when its island is live", () => {
    for (const env of [{}, { VERCEL_ENV: "development" }, { VERCEL_ENV: "preview" }]) {
      expect(objectiveAvailability("count-stalls", "run", small, env)).toEqual({ kind: "open" });
    }
    const production = { VERCEL_ENV: "production" };
    expect(objectiveAvailability("first-sprout", "run", small, production)).toEqual({ kind: "open" });
    expect(objectiveAvailability("count-stalls", "run", small, production)).toMatchObject({ kind: "locked", islandName: "Market Town" });
  });

  it("only the exact value production locks (a typo is not production)", () => {
    expect(objectiveAvailability("count-stalls", "run", small, { VERCEL_ENV: "Production" })).toEqual({ kind: "open" });
  });

  it("an objective whose island is missing from the catalog is locked on production, never open", () => {
    const broken: AvailabilityCatalog = { islands: [], objectives: [{ id: "orphan", island: "nowhere" }], steps: [] };
    expect(objectiveAvailability("orphan", "run", broken, { VERCEL_ENV: "production" }).kind).toBe("locked");
  });
});

describe("the generated catalog", () => {
  it("carries a boolean live for each of the 9 islands: only Home Farm is live (founder line 162, the public deploy)", () => {
    expect(catalog.islands).toHaveLength(9);
    for (const island of catalog.islands) {
      expect(island.live, island.id).toBe(island.id === "home-farm");
    }
  });

  it("on production only Home Farm's objectives are open, and none locks elsewhere", () => {
    for (const objective of catalog.objectives) {
      expect(objectiveAvailability(objective.id, "run", catalog, { VERCEL_ENV: "production" }).kind, objective.id).toBe(objective.island === "home-farm" ? "open" : "locked");
      expect(objectiveAvailability(objective.id, "run", catalog, {}).kind, objective.id).toBe("open");
    }
  });
});
