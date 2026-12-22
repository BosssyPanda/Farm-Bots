import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { LESSON_ORDER } from "../../scripts/content/sql.mjs";

const registry = JSON.parse(readFileSync(join(process.cwd(), "lib/content/sql/registry.generated.json"), "utf8"));

describe("the order players meet the database topics", () => {
  it("is Reading first, written once, and the game's list follows it", () => {
    const codes = registry.islands[0].concepts.map((concept) => concept.code);
    expect(codes).toEqual([...LESSON_ORDER]);
    expect(codes.slice(0, 3)).toEqual(["A3.1.1", "A3.3.2", "A3.3.3"]);
  });
});
