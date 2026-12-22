// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FONT_CHARS, fileNameOf, nameBoxes, wallColumns, wallText, WALL_COLUMNS, WALL_MAX_CHARS } from "@/components/world/blocky/islands/archive/stage.mjs";
import { checkIslandScene, type IslandReply } from "@/components/world/host/islandScene";
import { buildIslandPayload } from "@/components/world/host/islandPayload";
import { collectTransferables } from "@/components/world/host/islandWorkerProtocol";
import { callViewOf } from "@/components/world/islands/archive-tower/archiveReplay";
import { buildArchiveTowerIsland, type ArchiveSite } from "@/components/world/islands/archive-tower/blockyBuild";
import { ARCHIVE_TOWER_SCENE } from "@/components/world/islands/archive-tower/blockyScene";
import type { ReplayRun } from "@/lib/sim/types";

const DIR = path.join(process.cwd(), "fixtures", "engine", "archive-tower");

/** The 5 captured real engine runs of harvest-log (fixtures/engine/archive-tower). */
function replayOf(id: string): IslandReply {
  const run = (JSON.parse(readFileSync(path.join(DIR, `${id}.json`), "utf8")) as { run: ReplayRun }).run;
  return { start: run.start, call: run.call ?? null, frames: run.frames };
}

describe("Archive Tower's scene data (look-samples commit 8a8aeba, option B)", () => {
  it("opens on Day, the founder's picked light, and cycles day, dusk, night, golden", () => {
    const { id, sky, camera, screen } = ARCHIVE_TOWER_SCENE;
    expect({ id, sky }).toEqual({ id: "archive-tower", sky: { opening: "day", order: ["day", "dusk", "night", "golden"] } });
    expect(camera?.tour).toEqual(["hero", "landmark", "field", "wide", "under", "hero"]);
    expect(screen?.kicker).toBe("Island 05");
    expect(screen?.name).toBe("Archive Tower");
    expect(screen?.times.map((time) => time.value)).toEqual(["day", "dusk", "night", "golden"]);
    expect(checkIslandScene(ARCHIVE_TOWER_SCENE)).toBe(ARCHIVE_TOWER_SCENE);
  });
});

describe("the island worker's payload for Archive Tower (real build)", () => {
  const request = { kind: "build", protocol: 1, id: 1, islandId: "archive-tower", seed: ARCHIVE_TOWER_SCENE.seed } as const;
  const payload = buildIslandPayload(request, { "archive-tower": buildArchiveTowerIsland });
  const site = payload.site as ArchiveSite;

  it("carries the island, its two islets and the anchors the stage reads", () => {
    expect(payload.islets).toHaveLength(2);
    for (const name of ["bossy", "tower", "owlPerch", "spire", "resultWall", "rackOpenDrawer", "pressHouse_platen", "indexHouse_drawer3_4"]) expect(payload.island.anchors[name], name).toBeDefined();
    expect(site.fall.x1).toBeGreaterThan(site.fall.x0);
    expect(site.hanging).toHaveLength(6);
    expect(site.isletGlows).toHaveLength(2);
    expect(site.isletTealGlows).toHaveLength(2);
    expect(site.crowns.length).toBeGreaterThan(0);
  });

  it("survives a structured clone with every typed array transferred, and holds no functions", () => {
    const transfer = collectTransferables(payload);
    expect(transfer.length).toBeGreaterThanOrEqual(10);
    const copy = structuredClone(payload, { transfer });
    expect(copy.counts).toEqual(payload.counts);
    expect((copy.site as ArchiveSite).hanging).toHaveLength(6);
  });
});

describe("the Result Wall's font", () => {
  it("draws every character a file name or a returned total needs", () => {
    for (const ch of "0123456789-.MONDAYTUESFRIHVLG_") expect(FONT_CHARS).toContain(ch);
  });

  it("builds a text as 3-wide glyph columns with an empty column between glyphs", () => {
    expect(wallColumns("27")).toHaveLength(7);
    expect(wallColumns("240")).toHaveLength(11);
    expect(wallColumns("240").length).toBeLessThanOrEqual(WALL_COLUMNS - 4); // the seal takes the wall's right end
    expect(wallColumns("-1").flat().length).toBeGreaterThan(0);
  });

  it("keeps a returned value of at most 3 characters, drops what the font cannot draw", () => {
    expect(wallText("27")).toBe("27");
    expect(wallText("-1")).toBe("-1");
    expect(wallText("12345")).toHaveLength(WALL_MAX_CHARS);
    expect(wallText("27L")).toBe("27");
    expect(wallText("{1, 2}")).toBe("12");
  });

  it("reads the file name from the call's first argument, as the engine sends it (a quoted literal)", () => {
    expect(fileNameOf('"monday.txt"')).toBe("MONDAY.TXT");
    expect(fileNameOf("monday.txt")).toBeNull();
    expect(fileNameOf('""')).toBeNull();
    expect(fileNameOf('"a-very-long-harvest-file-name.txt"')?.length).toBeLessThanOrEqual(14);
    expect(nameBoxes("MONDAY.TXT").length).toBeGreaterThan(10);
  });
});

describe("what the stage shows for each of the 5 real runs", () => {
  const ids = readdirSync(DIR).filter((name) => name.endsWith(".json") && !name.endsWith(".meta.json")).map((name) => name.replace(".json", ""));

  it("has all 5 captured", () => {
    expect(ids.sort()).toEqual(["harvest-log", "harvest-log-crash", "harvest-log-overwrite", "harvest-log-starter", "harvest-log-wrong-total"]);
  });

  it("every captured run is one end frame: the engine sends no read or write steps, so none are drawn", () => {
    for (const id of ids) expect(replayOf(id).frames.map((frame) => frame.a)).toEqual(["end"]);
  });

  it("shows the file the call named and the number it returned, right when it matches what the checks expected", () => {
    expect(callViewOf(replayOf("harvest-log"))).toEqual({ fileName: "MONDAY.TXT", wall: "27", outcome: "right" });
    expect(callViewOf(replayOf("harvest-log-overwrite"))).toEqual({ fileName: "MONDAY.TXT", wall: "27", outcome: "right" });
  });

  it("shows a wrong total as wrong, and a call that never returned as a red X", () => {
    expect(callViewOf(replayOf("harvest-log-wrong-total"))).toEqual({ fileName: "MONDAY.TXT", wall: "28", outcome: "wrong" });
    expect(callViewOf(replayOf("harvest-log-starter"))).toEqual({ fileName: "MONDAY.TXT", wall: "0", outcome: "wrong" });
    expect(callViewOf(replayOf("harvest-log-crash"))).toEqual({ fileName: "MONDAY.TXT", wall: "X", outcome: "crashed" });
  });

  it("shows nothing when the reply has no visible call (a free plot's run)", () => {
    expect(callViewOf(null)).toBeNull();
    expect(callViewOf({ ...replayOf("harvest-log"), call: null })).toBeNull();
  });
});
