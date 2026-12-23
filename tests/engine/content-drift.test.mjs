// @vitest-environment node
// The drift test (M1 step 5a, build item 6; golden rule 5): the two generated files are gitignored, so
// nothing checked in can drift, and this test pins the rest. content:gen is deterministic (two copies of
// the repo's content, written at different times, generate byte-identical files), and the jar's
// ContentIndex matches the catalog by hash: Main --version's contentHash is the SHA-256 prefix of the
// lib/content/catalog.generated.json that the same content:gen run wrote, so the engine never grades with
// a registry the app's catalog does not describe.
// Fix round 1 item 4 (finding 9): the staleness half runs on a copy of the repo, built and then edited, so it
// can fail: content:gen --check must name both files, and the jar must no longer match the new catalog. (The
// step 5a version checked the repo's files right after a build had regenerated them, so it could never fail.)
// The JDK 17 test runs (and fails) when no JDK 17 is installed; ALLOW_NO_JDK=1 skips it instead.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { CATALOG_PATH, CHALLENGES_PATH, INDEX_PATH, REGISTRY_PATH, STEP_INDEX_PATH, engineCatalogHash, generateContent, renderLessonTexts, renderPracticeBodies, renderStepBodies } from "../../scripts/content/gen.mjs";
import { loadContent } from "../../scripts/content/lib.mjs";
import { buildEngine } from "../../scripts/engine-build.mjs";
import { resolveJava17 } from "../../scripts/java-env.mjs";
import { jdk17Available } from "./production-flags.mjs";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const HASH_PREFIX_CHARS = 16;
const ONE_DAY_MS = 86_400_000;
const scratch = mkdtempSync(join(tmpdir(), "farm-bots-content-drift-"));
// A big folder: on a busy computer taking it away needs more than the usual 10 s.
afterAll(() => rmSync(scratch, { recursive: true, force: true }), 120_000);

const runJdkTests = jdk17Available() || process.env.ALLOW_NO_JDK !== "1";

/** What content:gen reads: the content, the API sources and the island checks classes. */
function copyInputs(name) {
  const root = join(scratch, name);
  for (const part of ["content", join("lib", "ui", "cards"), join("engine", "src", "farmbots", "api"), join("engine", "src", "farmbots", "islands")]) {
    cpSync(join(REPO_ROOT, part), join(root, part), { recursive: true });
  }
  return root;
}

function sha256(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

// The database content of Archive Tower: its file and the registry the game reads (lib/content/sql/).
const SQL_PATHS = ["lib/content/sql/archive-tower.generated.json", "lib/content/sql/registry.generated.json"];

describe("content:gen determinism", () => {
  it("generates byte-identical files from two copies of the repo's content written at different times", () => {
    const first = copyInputs("first");
    const second = copyInputs("second");
    const later = new Date(Date.now() + ONE_DAY_MS);
    utimesSync(join(second, "content"), later, later);
    // Plus one step body file per island that has lesson steps (Home Farm since the pilot landed on 2026-12-13).
    const stepBodies = Object.keys(renderStepBodies(loadContent(REPO_ROOT)));
    expect(stepBodies.length).toBeGreaterThan(0);
    // Plus the long lesson texts of the card's "Full lesson" tab: one file per island, and their index.
    const lessonTexts = Object.keys(renderLessonTexts(REPO_ROOT, loadContent(REPO_ROOT)));
    expect(lessonTexts.length).toBeGreaterThan(0);
    // Plus the practice questions (apart from the lesson): one file per island that has any, the database ones, and their index.
    const practice = Object.keys(renderPracticeBodies(loadContent(REPO_ROOT), REPO_ROOT));
    expect(practice.length).toBeGreaterThan(0);
    const outputs = [INDEX_PATH, CATALOG_PATH, REGISTRY_PATH, CHALLENGES_PATH, STEP_INDEX_PATH, ...stepBodies, ...lessonTexts, ...practice, ...SQL_PATHS];
    expect(generateContent({ root: first }).changed).toEqual(outputs);
    expect(generateContent({ root: second }).changed).toEqual(outputs);
    for (const rel of outputs) {
      expect(readFileSync(join(second, rel)).equals(readFileSync(join(first, rel))), rel).toBe(true);
    }
  }, 30_000);
});

describe.runIf(runJdkTests)("the jar and the catalog", () => {
  it("agree on a fresh build, and drift is caught: after a content edit both files are stale and the jar no longer matches", () => {
    const root = join(scratch, "drift");
    for (const part of ["content", join("engine", "src")]) cpSync(join(REPO_ROOT, part), join(root, part), { recursive: true });
    const { jar } = buildEngine({ root, outDir: join(scratch, "build") });
    const java = join(resolveJava17(), "bin", "java");
    const jarContentHash = () => {
      const version = spawnSync(java, ["-p", jar, "-m", "farmbots/farmbots.cli.Main", "--version"], { encoding: "utf8" });
      expect(version.status, version.stderr).toBe(0);
      return JSON.parse(version.stdout).contentHash;
    };
    expect(() => generateContent({ root, check: true })).not.toThrow();
    // The jar carries the engine's view of the catalog: the generated file without each island's `live` flag (M1 step 8).
    const catalogText = readFileSync(join(root, CATALOG_PATH), "utf8");
    const catalogHash = engineCatalogHash(JSON.parse(catalogText));
    expect(catalogHash).not.toBe(sha256(catalogText));
    expect(jarContentHash()).toBe(catalogHash.slice(0, HASH_PREFIX_CHARS));
    expect(readFileSync(join(root, INDEX_PATH), "utf8")).toContain(`CATALOG_HASH = "${catalogHash}"`);

    // The content changes after the build: one title.
    const spec = join(root, "content", "islands", "home-farm", "objectives", "first-sprout", "spec.json");
    const before = readFileSync(spec, "utf8");
    writeFileSync(spec, before.replace('"title": "First Sprout"', '"title": "First Sprouts"'));
    expect(readFileSync(spec, "utf8")).not.toBe(before);
    expect(() => generateContent({ root, check: true })).toThrow(
      `content:gen: ${INDEX_PATH} is stale: run npm run content:gen\ncontent:gen: ${CATALOG_PATH} is stale: run npm run content:gen\n` +
        `content:gen: ${CHALLENGES_PATH} is stale: run npm run content:gen`,
    );
    const regenerated = generateContent({ root });
    expect(regenerated.changed).toEqual([INDEX_PATH, CATALOG_PATH, CHALLENGES_PATH]);
    expect(regenerated.catalogHash).not.toBe(catalogHash);
    expect(jarContentHash()).not.toBe(regenerated.catalogHash.slice(0, HASH_PREFIX_CHARS));
  }, 180_000);
});

describe.skipIf(runJdkTests)("the jar and the catalog", () => {
  it("SKIPPED: no JDK 17 on this machine and ALLOW_NO_JDK=1", () => {});
});
