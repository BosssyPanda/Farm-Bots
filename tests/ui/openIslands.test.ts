// @vitest-environment node
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { KIT_ISLAND_IDS } from "@/components/screens/kitIsland/kitIslands";
import { islandAvailability, isComingSoon, openKitIslands } from "@/lib/ui/availability";
import { openIslandIds } from "@/lib/ui/openIslands";
import type { IslandEntry } from "@/components/world/islands/registry";

const entry = (id: IslandEntry["id"]): Pick<IslandEntry, "id" | "availability"> => ({ id, availability: "coming-soon" });

describe("openIslandIds: the islands with a game screen that this deployment lets players enter", () => {
  it("on the production deployment (VERCEL_ENV exactly production) holds all 9 islands: every island.json says live (founder, 24 Dec 2026)", () => {
    expect(openIslandIds({ VERCEL_ENV: "production" })).toEqual([...KIT_ISLAND_IDS]);
    expect(KIT_ISLAND_IDS).toHaveLength(9);
  });

  it.each([
    ["development", {}],
    ["a preview", { VERCEL_ENV: "preview" }],
    ["a development deployment", { VERCEL_ENV: "development" }],
    ["a different spelling of production", { VERCEL_ENV: "Production" }],
    ["an empty value", { VERCEL_ENV: "" }],
  ])("in %s holds every island with a game screen", (_name, env) => {
    expect(openIslandIds(env)).toEqual([...KIT_ISLAND_IDS]);
  });

  it("follows the live flag it is given, not a list of its own", () => {
    const registry = [
      { id: "home-farm", live: true },
      { id: "market-town", live: true },
      { id: "harbor-warehouse", live: true },
      { id: "hedge-maze", live: false },
      { id: "observatory", live: false },
      { id: "windmill-works", live: false },
      { id: "clockwork-workshop", live: true },
      { id: "archive-tower", live: false },
      { id: "signal-lighthouse", live: true },
    ];
    expect(openIslandIds({ VERCEL_ENV: "production" }, registry)).toEqual(["home-farm", "market-town", "harbor-warehouse", "clockwork-workshop", "signal-lighthouse"]);
    expect(openIslandIds({ VERCEL_ENV: "production" }, [{ id: "home-farm", live: false }, { id: "market-town", live: true }, { id: "harbor-warehouse", live: false }, { id: "hedge-maze", live: false }, { id: "observatory", live: false }, { id: "windmill-works", live: false }, { id: "clockwork-workshop", live: false }, { id: "archive-tower", live: false }, { id: "signal-lighthouse", live: false }])).toEqual(["market-town"]);
  });

  it("throws for an island with a game screen that the registry does not hold, never guesses", () => {
    expect(() => openIslandIds({}, [{ id: "home-farm", live: true }])).toThrow(RangeError);
  });
});

describe("islandAvailability and isComingSoon read the server's list", () => {
  it("an island with a game screen is playable when listed and coming soon when not", () => {
    expect(islandAvailability(entry("market-town"), ["home-farm", "market-town"])).toBe("playable");
    expect(islandAvailability(entry("market-town"), ["home-farm"])).toBe("coming-soon");
    expect(isComingSoon(entry("market-town"), ["home-farm"])).toBe(true);
    expect(isComingSoon(entry("home-farm"), ["home-farm"])).toBe(false);
  });

  it("an island without a game screen keeps the registry's value whatever the list says", () => {
    expect(islandAvailability(entry("no-such-island" as IslandEntry["id"]), ["no-such-island" as IslandEntry["id"]])).toBe("coming-soon");
    expect(islandAvailability({ id: "no-such-island" as IslandEntry["id"], availability: "playable" }, [])).toBe("playable");
  });

  it("openKitIslands applies the production lock to the islands it is given only", () => {
    const facts = { production: true, live: (id: string) => id === "home-farm" };
    expect(openKitIslands(["home-farm", "market-town"], facts)).toEqual(["home-farm"]);
    expect(openKitIslands(["home-farm", "market-town"], { ...facts, production: false })).toEqual(["home-farm", "market-town"]);
  });
});

/** Every .ts and .tsx file under `dir`, as repo-relative paths. */
function sourcesUnder(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (name === "node_modules" || name === ".next") continue;
    if (statSync(path).isDirectory()) out.push(...sourcesUnder(path));
    else if (/\.(ts|tsx)$/.test(name)) out.push(path);
  }
  return out;
}

describe("the decision stays on the server", () => {
  it("no client module imports lib/ui/openIslands (it reads VERCEL_ENV, which the browser does not have)", () => {
    const root = process.cwd();
    const clients = ["app", "components", "lib"].flatMap((dir) => sourcesUnder(join(root, dir))).filter((file) => /^\s*["']use client["']/m.test(readFileSync(file, "utf8").slice(0, 400)));
    expect(clients.length).toBeGreaterThan(10);
    const leaks = clients.filter((file) => /from\s+["'](?:@\/lib\/ui\/openIslands|\.{1,2}\/(?:[\w/.]*\/)?openIslands)["']/.test(readFileSync(file, "utf8")));
    expect(leaks).toEqual([]);
  });
});
