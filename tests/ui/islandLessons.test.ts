// @vitest-environment node
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { getConcept } from "@/lib/ui/concepts";
import { islandLessons } from "@/lib/ui/islandLessons";
import type { IbCode, IslandId } from "@/fixtures/engine/first-pass/types";

const ISLANDS = readdirSync(join(process.cwd(), "content/islands")).sort() as IslandId[];

const conceptDirs = (island: string): string[] => readdirSync(join(process.cwd(), "content/islands", island, "concepts")).sort();

describe("islandLessons reads the lessons of the island the page shows, and only that island's", () => {
  it.each(ISLANDS)("%s: one lesson per concept it has, every concept its own", async (island) => {
    const lessons = await islandLessons(island);
    expect(Object.keys(lessons).sort()).toEqual(conceptDirs(island));
    for (const concept of Object.keys(lessons)) expect(getConcept(concept as IbCode).island, concept).toBe(island);
  });
});
