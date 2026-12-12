/**
 * Bundle budgets (AGENTS.md 6.3): initial JS at most 300 KB gz per route, CSS
 * at most 35 KB gz in total. Read from a Next 15.5 App Router build (.next/).
 *
 * First-load JS of a page route = the unique JS files of its page entry in
 * app-build-manifest.json plus every layout, template and boundary entry on its
 * segment path (Next creates one client entry per such file, and the browser
 * loads them with the page). Next's own "First Load JS" column counts the page
 * entry alone, so these figures are higher by the layout and boundary chunks.
 * Route handlers serve no HTML and load no JS: listed, never budgeted.
 * v1's "/" (until cutover) and the /dev/** tools (404 in production) are measured
 * and printed but never fail the check (NOT_ENFORCED).
 * Total CSS = every file under .next/static/css. Sizes are gzip level 9, as in
 * Next's build table; 1 kB = 1,000 bytes. Types: budget.d.mts.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";

export const KB = 1000;
export const BUDGETS = Object.freeze({ jsPerRouteBytes: 300 * KB, cssTotalBytes: 35 * KB });
/**
 * Routes that are measured and printed but never fail the check, with the reason.
 * A key ending in "/**" covers that path and every route below it, by whole
 * segments ("/dev/**" covers /dev and /dev/ui, not /devtools); any other key is one route.
 */
export const NOT_ENFORCED = Object.freeze({ "/": "v1 page until cutover", "/dev/**": "dev tool, 404 in production" });
const SUBTREE = "/**";
/** App Router files whose client entries load with every page below their folder. */
export const SEGMENT_FILES = Object.freeze([
  "layout",
  "template",
  "error",
  "loading",
  "not-found",
  "global-error",
  "forbidden",
  "unauthorized",
]);
export const GZIP_LEVEL = 9;
export const CSS_TOTAL = "CSS total";

const PAGE_SUFFIX = "/page";
const ROUTE_SUFFIX = "/route";
const isRecord = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const sum = (numbers) => numbers.reduce((total, n) => total + n, 0);

/** @param {unknown} json */
export function parseAppBuildManifest(json) {
  if (!isRecord(json) || !isRecord(json.pages)) {
    throw new Error('app-build-manifest.json: expected an object with a "pages" object');
  }
  for (const [entry, files] of Object.entries(json.pages)) {
    if (!Array.isArray(files) || !files.every((file) => typeof file === "string")) {
      throw new Error(`app-build-manifest.json: "${entry}" must be a list of file names`);
    }
  }
  return Object.fromEntries(Object.entries(json.pages).map(([entry, files]) => [entry, [...files]]));
}

/** @param {unknown} json */
export function parseAppPathRoutes(json) {
  if (!isRecord(json)) throw new Error("app-path-routes-manifest.json: expected an object");
  for (const [entry, route] of Object.entries(json)) {
    if (typeof route !== "string") {
      throw new Error(`app-path-routes-manifest.json: "${entry}" must map to a route string`);
    }
  }
  return { ...json };
}

/** Layout, template and boundary entries from the root down to the page's own folder. */
function segmentEntries(pageEntry, pages) {
  const segments = pageEntry.slice(0, -PAGE_SUFFIX.length).split("/").filter(Boolean);
  const folders = ["", ...segments.map((_, i) => `/${segments.slice(0, i + 1).join("/")}`)];
  return folders
    .flatMap((folder) => SEGMENT_FILES.map((name) => `${folder}/${name}`))
    .filter((key) => Object.hasOwn(pages, key));
}

/**
 * @param {Record<string, string[]>} pages
 * @param {Record<string, string>} routes
 */
export function routeChunks(pages, routes) {
  const routeOf = (entry) => {
    if (!Object.hasOwn(routes, entry)) throw new Error(`app-path-routes-manifest.json has no route for "${entry}"`);
    return routes[entry];
  };
  const entries = Object.keys(pages).sort(byText);
  const pageRoutes = entries
    .filter((entry) => entry.endsWith(PAGE_SUFFIX))
    .map((entry) => {
      const files = [entry, ...segmentEntries(entry, pages)].flatMap((key) => pages[key]);
      const js = [...new Set(files.filter((file) => file.endsWith(".js")))].sort(byText);
      return { route: routeOf(entry), entry, js };
    })
    .sort((a, b) => byText(a.route, b.route));
  const handlers = entries
    .filter((entry) => entry.endsWith(ROUTE_SUFFIX))
    .map(routeOf)
    .sort(byText);
  return { pages: pageRoutes, handlers };
}

/** @param {Buffer} data */
export function gzipSize(data) {
  return gzipSync(data, { level: GZIP_LEVEL }).length;
}

function readJson(file) {
  return JSON.parse(readFileSync(file, "utf8"));
}

function listFiles(distDir, relDir, extension) {
  const absDir = path.join(distDir, relDir);
  if (!existsSync(absDir)) return [];
  return readdirSync(absDir, { withFileTypes: true })
    .flatMap((entry) => {
      const rel = `${relDir}/${entry.name}`;
      if (entry.isDirectory()) return listFiles(distDir, rel, extension);
      return entry.isFile() && entry.name.endsWith(extension) ? [rel] : [];
    })
    .sort(byText);
}

/**
 * Measures a finished build folder. Throws when it is missing or incomplete.
 * @param {string} distDir
 */
export function measureBuild(distDir) {
  const manifestFile = path.join(distDir, "app-build-manifest.json");
  if (!existsSync(manifestFile)) throw new Error(`${manifestFile} not found: run next build first`);
  const pages = parseAppBuildManifest(readJson(manifestFile));
  const routes = parseAppPathRoutes(readJson(path.join(distDir, "app-path-routes-manifest.json")));
  const buildId = readFileSync(path.join(distDir, "BUILD_ID"), "utf8").trim();
  const sizes = new Map();
  const sizeOf = (file) => {
    if (!sizes.has(file)) sizes.set(file, gzipSize(readFileSync(path.join(distDir, file))));
    return sizes.get(file);
  };
  const chunks = routeChunks(pages, routes);
  const cssFiles = listFiles(distDir, "static/css", ".css");
  return {
    buildId,
    routes: chunks.pages.map((r) => ({ route: r.route, entry: r.entry, jsFiles: r.js, jsBytes: sum(r.js.map(sizeOf)) })),
    handlers: chunks.handlers,
    cssFiles,
    cssBytes: sum(cssFiles.map(sizeOf)),
  };
}

function budgetRow(name, bytes, limit, reason) {
  if (!Number.isInteger(bytes) || bytes < 0) throw new RangeError(`${name}: size must be a whole number of bytes`);
  return { name, bytes, limit, enforced: reason === null, over: bytes > limit, note: reason ?? "" };
}

/**
 * Why `route` is reported but not enforced, or null when it is enforced.
 * @param {string} route
 * @param {Readonly<Record<string, string>>} [notEnforced]
 */
export function notEnforcedReason(route, notEnforced = NOT_ENFORCED) {
  if (Object.hasOwn(notEnforced, route)) return notEnforced[route];
  const subtree = Object.keys(notEnforced).find((key) => {
    if (!key.endsWith(SUBTREE)) return false;
    const base = key.slice(0, -SUBTREE.length);
    return route === base || route.startsWith(`${base}/`);
  });
  return subtree === undefined ? null : notEnforced[subtree];
}

/**
 * @param {{ routes: readonly { route: string, jsBytes: number }[], cssBytes: number }} measured
 * @param {{ jsPerRouteBytes: number, cssTotalBytes: number }} [budgets]
 * @param {Readonly<Record<string, string>>} [notEnforced]
 */
export function evaluateBudgets(measured, budgets = BUDGETS, notEnforced = NOT_ENFORCED) {
  const rows = [...measured.routes]
    .sort((a, b) => byText(a.route, b.route))
    .map((r) => budgetRow(r.route, r.jsBytes, budgets.jsPerRouteBytes, notEnforcedReason(r.route, notEnforced)));
  const css = budgetRow(CSS_TOTAL, measured.cssBytes, budgets.cssTotalBytes, null);
  const failures = [...rows, css].filter((row) => row.enforced && row.over).map((row) => row.name);
  return { rows, css, failures, pass: failures.length === 0 };
}

const kB = (bytes) => `${(bytes / KB).toFixed(1)} kB`;
const grouped = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

function status(row) {
  const size = row.over ? `OVER by ${kB(row.bytes - row.limit)}` : "within budget";
  return row.enforced ? (row.over ? size : "ok") : `${size}; reported, not enforced: ${row.note}`;
}

/**
 * The printed report: one line per page route, the CSS total, then the verdict.
 * @param {ReturnType<typeof evaluateBudgets>} result
 * @param {{ buildId: string, handlers: readonly string[] }} meta
 */
export function formatReport(result, meta) {
  const table = [["Route", "First-load JS (gzip)", "Budget", "Status"]].concat(
    [...result.rows, result.css].map((row) => [row.name, `${kB(row.bytes)} (${grouped(row.bytes)} B)`, kB(row.limit), status(row)]),
  );
  const widths = table[0].map((_, col) => Math.max(...table.map((cells) => cells[col].length)));
  const lines = table.map((cells) => cells.map((c, col) => (col === cells.length - 1 ? c : c.padEnd(widths[col]))).join("  "));
  const n = result.failures.length;
  return [
    `Bundle budgets (AGENTS.md 6.3), build ${meta.buildId}. gzip level ${GZIP_LEVEL}; 1 kB = 1,000 bytes, as in Next's build table.`,
    "First-load JS = the page entry plus the layout, template and boundary entries on its path (.next/app-build-manifest.json).",
    "",
    ...lines,
    `Route handlers (no first-load JS, not budgeted): ${meta.handlers.length > 0 ? meta.handlers.join(", ") : "none"}`,
    "",
    n === 0 ? "PASS: every enforced budget is met." : `FAIL: ${n} budget${n === 1 ? "" : "s"} over: ${result.failures.join(", ")}`,
    "",
  ].join("\n");
}
