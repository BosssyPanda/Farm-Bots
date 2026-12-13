// @vitest-environment node
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { afterEach, describe, expect, it } from "vitest";
import {
  BUDGETS,
  KB,
  NOT_ENFORCED,
  evaluateBudgets,
  formatReport,
  gzipSize,
  measureBuild,
  notEnforcedReason,
  parseAppBuildManifest,
  parseAppPathRoutes,
  routeChunks,
} from "@/scripts/qa/lib/budget.mjs";

/**
 * scripts/budget.mjs (AGENTS.md 6.3): first-load JS per route at most 300 KB gz,
 * total CSS at most 35 KB gz. v1's "/" (until cutover) and the /dev/** tools (404 in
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
  const limit = BUDGETS.jsPerRouteBytes;

  it("are 300 KB of JS per route and 35 KB of CSS in total, with 1 KB = 1,000 bytes", () => {
    expect(KB).toBe(1000);
    expect(BUDGETS).toEqual({ jsPerRouteBytes: 300_000, cssTotalBytes: 35_000 });
    expect(NOT_ENFORCED).toEqual({ "/": "v1 page until cutover", "/dev/**": "dev tool, 404 in production" });
  });

  it("passes at the limit and fails one byte over it", () => {
    const atLimit = evaluateBudgets({ routes: [{ route: "/map", jsBytes: limit }], cssBytes: BUDGETS.cssTotalBytes });
    expect(atLimit.pass).toBe(true);
    const over = evaluateBudgets({ routes: [{ route: "/map", jsBytes: limit + 1 }], cssBytes: 0 });
    expect(over.pass).toBe(false);
    expect(over.failures).toEqual(["/map"]);
  });

  it("reports v1's / over budget without failing", () => {
    const result = evaluateBudgets({ routes: [{ route: "/", jsBytes: limit * 2 }], cssBytes: 0 });
    expect(result.pass).toBe(true);
    expect(result.rows[0]).toMatchObject({ name: "/", enforced: false, over: true });
  });

  it("matches /dev/** by whole path segments and every other key exactly", () => {
    expect(notEnforcedReason("/dev/x")).toBe("dev tool, 404 in production");
    expect(notEnforcedReason("/dev/ui/nested")).toBe("dev tool, 404 in production");
    expect(notEnforcedReason("/dev")).toBe("dev tool, 404 in production");
    expect(notEnforcedReason("/")).toBe("v1 page until cutover");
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

  it("prints a table that says / is not enforced until cutover", () => {
    const result = evaluateBudgets({
      routes: [
        { route: "/", jsBytes: 214_768 },
        { route: "/map", jsBytes: limit + 500 },
      ],
      cssBytes: 6_426,
    });
    const text = formatReport(result, { buildId: "test-build", handlers: ["/api/run"] });
    expect(text).toContain("214.8 kB");
    expect(text).toMatch(/\/\s.*not enforced.*cutover/);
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
