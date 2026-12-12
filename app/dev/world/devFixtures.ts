/**
 * Server-side reader for what /dev/world labels as FIXTURE: the island catalog the registry was joined with,
 * and the new-player progress whose suggestedNext the map rings. Each label comes from the file's sidecar.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { ISLAND_CATALOG_SOURCE, isIslandId, type IslandId } from "@/components/world/islands/registry";

const PROGRESS_FIXTURE = "fixtures/engine/first-pass/progress.json";

export interface WorldDevFixtures {
  readonly catalogLabel: string;
  readonly progressLabel: string;
  readonly suggested: IslandId | null;
}

/** Paths resolve from the project root (Next.js runs there). */
function readJson(file: string): unknown {
  const parsed: unknown = JSON.parse(readFileSync(path.join(process.cwd(), file), "utf8"));
  return parsed;
}

function sidecarLabel(file: string): string {
  const meta = readJson(`${file}.meta.json`);
  if (typeof meta !== "object" || meta === null || !("label" in meta) || typeof meta.label !== "string") {
    throw new Error(`${file}.meta.json: label must be a string`);
  }
  return meta.label;
}

function suggestedNext(file: string): IslandId | null {
  const progress = readJson(file);
  if (typeof progress !== "object" || progress === null || !("suggestedNext" in progress)) throw new Error(`${file}: suggestedNext is missing`);
  const value = progress.suggestedNext;
  if (value === null) return null;
  if (typeof value === "string" && isIslandId(value)) return value;
  throw new Error(`${file}: suggestedNext must be an island id or null, got ${JSON.stringify(value)}`);
}

export function loadWorldDevFixtures(): WorldDevFixtures {
  return {
    catalogLabel: sidecarLabel(ISLAND_CATALOG_SOURCE),
    progressLabel: sidecarLabel(PROGRESS_FIXTURE),
    suggested: suggestedNext(PROGRESS_FIXTURE),
  };
}
