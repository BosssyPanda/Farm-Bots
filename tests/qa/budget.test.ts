// @vitest-environment node
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { afterEach, describe, expect, it } from "vitest";
import {
  BUDGETS,
  EDITOR_FILES,
  EDITOR_ROW,
  KB,
  NOT_ENFORCED,
  evaluateBudgets,
  formatReport,
  gzipSize,
  jsLimitFor,
  measureBuild,
  measureEditor,
  notEnforcedReason,
  parseAppBuildManifest,
  parseAppPathRoutes,
  routeChunks,
} from "@/scripts/qa/lib/budget.mjs";

/**
 * scripts/budget.mjs (AGENTS.md 6.3): first-load JS at most 150 KB gz on / and /title and 300 KB gz
 * on every other route, total CSS at most 35 KB gz, the editor files at most 1,200 KB gz. v1's /classic page and the /dev/** tools (404 in
 * production) are reported but never enforced.
 * The manifest fixtures are hand-made in the shape Next 15.5 writes to .next/.
 */

const FIXTURES = path.resolve(__dirname, "fixtures", "budget");
const readJson = (name: string): unknown => JSON.parse(readFileSync(path.join(FIXTURES, name), "utf8"));
const pages = parseAppBuildManifest(readJson("app-build-manifest.json"));
const routes = parseAppPathRoutes(readJson("app-path-routes-manifest.json"));

const SHARED = ["static/chunks/main-app-b2.js", "static/chunks/webpack-a1.js"];
const ROOT_LAYOUT = ["static/chunks/app/error-e5.js", "static/chunks/app/layout-d4.js"];
const sorted = (files: string[]): string[] => [...files].sort();

let scratch: string | null = null;
afterEach(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true });
  scratch = null;
});

describe("manifest parsing", () => {
  it("reads the app build manifest and the route map", () => {
    expect(Object.keys(pages)).toHaveLength(9);
    expect(routes["/(game)/map/page"]).toBe("/map");
  });

  it.each([
    ["not an object", 42],
    ["no pages", {}],
    ["a non-array entry", { pages: { "/page": "static/chunks/a.js" } }],
    ["a non-string file", { pages: { "/page": [1] } }],
  ])("rejects an app build manifest with %s", (_case, json) => {
    expect(() => parseAppBuildManifest(json)).toThrow(/app-build-manifest/);
  });

  it("rejects a route map with a non-string route", () => {
    expect(() => parseAppPathRoutes({ "/page": 1 })).toThrow(/app-path-routes-manifest/);
  });
});

describe("route chunks", () => {
  const { pages: pageRoutes, handlers } = routeChunks(pages, routes);
  const js = (route: string): string[] => pageRoutes.find((r) => r.route === route)?.js ?? [];

  it("lists every page route, sorted, and keeps route handlers apart", () => {
    expect(pageRoutes.map((r) => r.route)).toEqual(["/", "/_not-found", "/dev/ui", "/map"]);
    expect(handlers).toEqual(["/api/run"]);
  });

  it("adds the root layout and root error boundary to every page, counting shared chunks once", () => {
    expect(js("/")).toEqual(
      sorted([...SHARED, ...ROOT_LAYOUT, "static/chunks/v1-scene-f6.js", "static/chunks/app/page-g7.js"]),
    );
    expect(js("/_not-found")).toEqual(sorted([...SHARED, ...ROOT_LAYOUT, "static/chunks/app/_not-found/page-m3.js"]));
  });

  it("adds nested layouts on the page's own path, including route groups, and no CSS", () => {
    expect(js("/dev/ui")).toEqual(
      sorted([...SHARED, ...ROOT_LAYOUT, "static/chunks/app/dev/layout-h8.js", "static/chunks/app/dev/ui/page-j0.js"]),
    );
    expect(js("/map")).toEqual(
      sorted([
        ...SHARED,
        ...ROOT_LAYOUT,
        "static/chunks/app/(game)/layout-k1.js",
        "static/chunks/app/(game)/map/page-l2.js",
      ]),
    );
  });

  it("fails loudly when a page entry has no route", () => {
    expect(() => routeChunks({ ...pages, "/orphan/page": ["static/chunks/x.js"] }, routes)).toThrow(/\/orphan\/page/);
  });
});

describe("budgets", () => {
  const limit = BUDGETS.jsFirstLoadBytes.default;

  it("are 150 KB on / and /title, 300 KB elsewhere, 35 KB of CSS and 1,200 KB of editor, with 1 KB = 1,000 bytes", () => {
    expect(KB).toBe(1000);
    expect(BUDGETS).toEqual({
      jsFirstLoadBytes: { "/": 150_000, "/title": 150_000, default: 300_000 },
      cssTotalBytes: 35_000,
      editorBytes: 1_200_000,
    });
    expect(jsLimitFor("/title")).toBe(150_000);
    expect(jsLimitFor("/")).toBe(150_000);
    expect(jsLimitFor("/map")).toBe(300_000);
    expect(jsLimitFor("default")).toBe(300_000);
    expect(NOT_ENFORCED).toEqual({ "/classic": "v1 page, kept until the founder removes it", "/dev/**": "dev tool, 404 in production" });
  });

  it("holds /title to 150 KB: passes at the limit, fails one byte over, and /map keeps 300 KB", () => {
    const title = BUDGETS.jsFirstLoadBytes["/title"];
    expect(evaluateBudgets({ routes: [{ route: "/title", jsBytes: title }], cssBytes: 0 }).pass).toBe(true);
    const over = evaluateBudgets({
      routes: [
        { route: "/title", jsBytes: title + 1 },
        { route: "/map", jsBytes: title + 1 },
      ],
      cssBytes: 0,
    });
    expect(over.failures).toEqual(["/title"]);
    expect(over.rows[0]).toMatchObject({ name: "/map", limit: 300_000, over: false });
    expect(over.rows[1]).toMatchObject({ name: "/title", limit: 150_000, over: true });
  });

  it("passes at the limit and fails one byte over it", () => {
    const atLimit = evaluateBudgets({ routes: [{ route: "/map", jsBytes: limit }], cssBytes: BUDGETS.cssTotalBytes });
    expect(atLimit.pass).toBe(true);
    const over = evaluateBudgets({ routes: [{ route: "/map", jsBytes: limit + 1 }], cssBytes: 0 });
    expect(over.pass).toBe(false);
    expect(over.failures).toEqual(["/map"]);
  });

  it("reports v1's /classic over budget without failing", () => {
    const result = evaluateBudgets({ routes: [{ route: "/classic", jsBytes: limit * 2 }], cssBytes: 0 });
    expect(result.pass).toBe(true);
    expect(result.rows[0]).toMatchObject({ name: "/classic", enforced: false, over: true });
  });

  it("matches /dev/** by whole path segments and every other key exactly", () => {
    expect(notEnforcedReason("/dev/x")).toBe("dev tool, 404 in production");
    expect(notEnforcedReason("/dev/ui/nested")).toBe("dev tool, 404 in production");
    expect(notEnforcedReason("/dev")).toBe("dev tool, 404 in production");
    expect(notEnforcedReason("/classic")).toBe("v1 page, kept until the founder removes it");
    expect(notEnforcedReason("/devtools")).toBeNull();
    expect(notEnforcedReason("/map")).toBeNull();
  });

  it("reports a /dev/x route over budget without failing the run", () => {
    const result = evaluateBudgets({
      routes: [
        { route: "/dev/x", jsBytes: limit * 2 },
        { route: "/map", jsBytes: limit },
      ],
      cssBytes: 0,
    });
    expect(result.pass).toBe(true);
    expect(result.failures).toEqual([]);
    expect(result.rows[0]).toMatchObject({
      name: "/dev/x",
      enforced: false,
      over: true,
      note: "dev tool, 404 in production",
    });
    const text = formatReport(result, { buildId: "test-build", handlers: [] });
    expect(text).toMatch(/\/dev\/x\s.*OVER by 300\.0 kB; reported, not enforced: dev tool, 404 in production/);
    expect(text).toContain("PASS: every enforced budget is met.");
  });

  it("still enforces a route that only starts with the same letters as /dev", () => {
    const result = evaluateBudgets({ routes: [{ route: "/devtools", jsBytes: limit + 1 }], cssBytes: 0 });
    expect(result.failures).toEqual(["/devtools"]);
  });

  it("fails when the CSS total is over budget", () => {
    const result = evaluateBudgets({ routes: [], cssBytes: BUDGETS.cssTotalBytes + 1 });
    expect(result.failures).toEqual(["CSS total"]);
    expect(result.pass).toBe(false);
  });

  it("prints a table that says /classic is not enforced", () => {
    const result = evaluateBudgets({
      routes: [
        { route: "/classic", jsBytes: 214_768 },
        { route: "/map", jsBytes: limit + 500 },
      ],
      cssBytes: 6_426,
    });
    const text = formatReport(result, { buildId: "test-build", handlers: ["/api/run"] });
    expect(text).toContain("214.8 kB");
    expect(text).toMatch(/\/classic\s.*not enforced.*founder removes it/);
    expect(text).toMatch(/\/map\s.*OVER by 0\.5 kB/);
    expect(text).toContain("/api/run");
    expect(text).toMatch(/FAIL: 1 budget over: \/map/);
  });
});

describe("gzip sizes from a build folder", () => {
  it("gzips at level 9, as Next's own build table does", () => {
    const data = Buffer.from("const farm = 'bots';\n".repeat(200));
    expect(gzipSize(data)).toBe(gzipSync(data, { level: 9 }).length);
  });

  it("sums each route's unique JS files and every CSS file", () => {
    scratch = mkdtempSync(path.join(os.tmpdir(), "fb-qa-budget-"));
    const dist = scratch;
    const contents = new Map<string, Buffer>();
    const write = (rel: string, data: Buffer): void => {
      mkdirSync(path.dirname(path.join(dist, rel)), { recursive: true });
      writeFileSync(path.join(dist, rel), data);
      contents.set(rel, data);
    };
    for (const files of Object.values(pages)) {
      for (const file of files) write(file, Buffer.from(`/* ${file} */ ${"x".repeat(file.length * 37)}`));
    }
    writeFileSync(path.join(dist, "BUILD_ID"), "test-build\n");
    writeFileSync(path.join(dist, "app-build-manifest.json"), JSON.stringify({ pages }));
    writeFileSync(path.join(dist, "app-path-routes-manifest.json"), JSON.stringify(routes));

    const measured = measureBuild(dist);
    const gz = (file: string): number => gzipSync(contents.get(file) ?? Buffer.alloc(0), { level: 9 }).length;
    const sum = (files: string[]): number => files.reduce((total, file) => total + gz(file), 0);
    const expectedRoot = sum([...SHARED, ...ROOT_LAYOUT, "static/chunks/v1-scene-f6.js", "static/chunks/app/page-g7.js"]);

    expect(measured.buildId).toBe("test-build");
    expect(measured.routes.find((r) => r.route === "/")?.jsBytes).toBe(expectedRoot);
    expect(measured.cssFiles).toEqual(["static/css/gallery-i9.css", "static/css/root-c3.css"]);
    expect(measured.cssBytes).toBe(sum(["static/css/gallery-i9.css", "static/css/root-c3.css"]));
    expect(measured.handlers).toEqual(["/api/run"]);
  });

  it("explains a missing build instead of reporting zero", () => {
    scratch = mkdtempSync(path.join(os.tmpdir(), "fb-qa-budget-"));
    expect(() => measureBuild(scratch ?? "")).toThrow(/next build/);
  });
});

describe("editor check", () => {
  const monaco = (): string => path.join(scratch ?? "", "monaco", "vs");
  const makeMonaco = (skip: readonly string[] = []): Map<string, Buffer> => {
    scratch = mkdtempSync(path.join(os.tmpdir(), "fb-qa-editor-"));
    const written = new Map<string, Buffer>();
    const files = ["editor-AbC12.js", "toggleHighContrast-XyZ.js", "assets/editorWebWorkerMain-Q9.js", "editor.js", "assets/ts.worker-Z.js"];
    for (const file of files.filter((f) => !skip.includes(f))) {
      const data = Buffer.from(`/* ${file} */ ${Math.random().toString(36).repeat(300)}`);
      mkdirSync(path.dirname(path.join(monaco(), file)), { recursive: true });
      writeFileSync(path.join(monaco(), file), data);
      written.set(file, data);
    }
    return written;
  };

  it("sums the gzip size of the three first-use files and ignores every other Monaco file", () => {
    const written = makeMonaco();
    const result = measureEditor(scratch ?? "");
    const names = ["editor-AbC12.js", "toggleHighContrast-XyZ.js", "assets/editorWebWorkerMain-Q9.js"];
    expect(EDITOR_FILES).toHaveLength(3);
    expect(result.files).toEqual(names);
    expect(result.bytes).toBe(names.reduce((total, n) => total + gzipSize(written.get(n) ?? Buffer.alloc(0)), 0));
  });

  it("fails loudly, naming the pattern, when a pattern finds no file", () => {
    makeMonaco(["toggleHighContrast-XyZ.js"]);
    expect(() => measureEditor(scratch ?? "")).toThrow(/toggleHighContrast-\*\.js.*matches no file/);
    makeMonaco(["assets/editorWebWorkerMain-Q9.js"]);
    expect(() => measureEditor(scratch ?? "")).toThrow(/editorWebWorkerMain-\*\.js/);
  });

  it("fails when a pattern matches two files, so a stale copy cannot hide", () => {
    makeMonaco();
    writeFileSync(path.join(monaco(), "editor-OLD.js"), "x");
    expect(() => measureEditor(scratch ?? "")).toThrow(/matches 2 files/);
  });

  it("passes at 1,200,000 B and fails one byte over, as its own row in the report", () => {
    const limit = BUDGETS.editorBytes;
    const at = evaluateBudgets({ routes: [], cssBytes: 0, editorBytes: limit });
    expect(at.pass).toBe(true);
    expect(at.editor).toMatchObject({ name: EDITOR_ROW, limit, over: false });
    const over = evaluateBudgets({ routes: [], cssBytes: 0, editorBytes: limit + 1 });
    expect(over.failures).toEqual([EDITOR_ROW]);
    const text = formatReport(over, { buildId: "test-build", handlers: [] });
    expect(text).toMatch(/Editor \(on first use\)\s+1200\.0 kB \(1,200,001 B\)\s+1200\.0 kB\s+OVER by 0\.0 kB/);
    expect(evaluateBudgets({ routes: [], cssBytes: 0 }).editor).toBeNull();
  });
});
