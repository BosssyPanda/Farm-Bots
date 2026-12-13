/**
 * Brief-common rule 6: no emoji anywhere in the [ui] helper's files. Scans every
 * text file under the [ui] globs that exist so far.
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT } from "./lib/tailwind";

const UI_PATHS = [
  "app/dev/ui",
  "components/ui",
  "components/icons",
  "e2e/ui",
  "lib/audio",
  "lib/design",
  "lib/ui",
  "lib/stores/session.ts",
  "lib/stores/settings.ts",
  "lib/stores/cockpit.ts",
  "scripts/ui",
  "tests/ui",
];

const TEXT_EXTENSIONS = new Set([".ts", ".tsx", ".mts", ".mjs", ".js", ".css", ".json", ".md"]);

/** Pictographs, the emoji presentation selector, the keycap mark and flag letters. */
const EMOJI = /\p{Extended_Pictographic}|\u{FE0F}|\u{20E3}|[\u{1F1E6}-\u{1F1FF}]/u;

function listFiles(target: string): string[] {
  if (!statSync(target).isDirectory()) return [target];
  return readdirSync(target).flatMap((entry) => listFiles(path.join(target, entry)));
}

describe("emoji", () => {
  const files = UI_PATHS.map((relative) => path.join(ROOT, relative))
    .filter(existsSync)
    .flatMap(listFiles)
    .filter((file) => TEXT_EXTENSIONS.has(path.extname(file)));

  it("scans the [ui] files", () => {
    expect(files.length).toBeGreaterThan(40);
  });

  it("the pattern catches emoji and passes plain typography", () => {
    expect(EMOJI.test("ok \u{1F33E}")).toBe(true);
    expect(EMOJI.test("\u2600\uFE0F")).toBe(true);
    expect(EMOJI.test("8\u00d7 speed \u00b7 3.2 s, 1,024 px")).toBe(false);
  });

  it("finds none in any [ui] file", () => {
    const hits = files.flatMap((file) =>
      readFileSync(file, "utf8")
        .split("\n")
        .flatMap((line, index) => (EMOJI.test(line) ? [`${path.relative(ROOT, file)}:${index + 1}`] : [])),
    );
    expect(hits).toEqual([]);
  });
});
