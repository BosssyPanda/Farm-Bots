// @vitest-environment node
import { describe, expect, it } from "vitest";
import { loadWorldDevFixtures } from "@/app/dev/world/devFixtures";
import catalogMeta from "@/fixtures/engine/first-pass/catalog.json.meta.json";
import progress from "@/fixtures/engine/first-pass/progress.json";
import progressMeta from "@/fixtures/engine/first-pass/progress.json.meta.json";

describe("/dev/world FIXTURE labels (read on the server from each fixture's sidecar)", () => {
  it("labels the catalog the registry was joined with and the progress whose suggestion the map rings", () => {
    const fixtures = loadWorldDevFixtures();
    expect(fixtures.catalogLabel).toBe(catalogMeta.label);
    expect(fixtures.catalogLabel.startsWith("fixture: real catalog copy (9 islands")).toBe(true);
    expect(fixtures.progressLabel).toBe(progressMeta.label);
    expect(fixtures.progressLabel.startsWith("fixture: ")).toBe(true);
  });

  it("passes the progress fixture's suggested island through as a registry id", () => {
    expect(loadWorldDevFixtures().suggested).toBe(progress.suggestedNext);
    expect(loadWorldDevFixtures().suggested).toBe("home-farm");
  });
});
