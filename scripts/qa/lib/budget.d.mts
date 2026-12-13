/** Types for budget.mjs (bundle budgets, AGENTS.md 6.3). Keep in step with the implementation. */

export interface Budgets {
  /** First-load JS per route; "default" covers every route not named. */
  jsFirstLoadBytes: Readonly<Record<string, number> & { default: number }>;
  cssTotalBytes: number;
  /** The Monaco files a first use loads, gzip. */
  editorBytes: number;
}

export interface RouteChunks {
  /** URL path, e.g. "/" or "/dev/ui". */
  route: string;
  /** app-build-manifest.json key, e.g. "/dev/ui/page". */
  entry: string;
  /** Unique JS files the route loads first, sorted. */
  js: string[];
}

export interface MeasuredRoute {
  route: string;
  entry: string;
  jsFiles: string[];
  jsBytes: number;
}

export interface MeasuredBuild {
  buildId: string;
  routes: MeasuredRoute[];
  /** Route handlers (no first-load JS, never budgeted). */
  handlers: string[];
  cssFiles: string[];
  cssBytes: number;
}

export interface BudgetRow {
  name: string;
  bytes: number;
  limit: number;
  enforced: boolean;
  over: boolean;
  /** Why the row is not enforced; empty when it is. */
  note: string;
}

export interface BudgetResult {
  rows: BudgetRow[];
  css: BudgetRow;
  /** The editor row; null when the editor was not measured. */
  editor: BudgetRow | null;
  /** Names of enforced rows over their budget. */
  failures: string[];
  pass: boolean;
}

export declare const KB: number;
export declare const BUDGETS: Readonly<Budgets>;
export declare const NOT_ENFORCED: Readonly<Record<string, string>>;
export declare const SEGMENT_FILES: readonly string[];
export declare const GZIP_LEVEL: number;
export declare const CSS_TOTAL: string;
export declare const EDITOR_ROW: string;
export declare const EDITOR_FILES: readonly string[];

export declare function jsLimitFor(route: string, limits?: Budgets["jsFirstLoadBytes"]): number;
export declare function measureEditor(
  publicDir: string,
  patterns?: readonly string[],
): { files: string[]; bytes: number };

export declare function parseAppBuildManifest(json: unknown): Record<string, string[]>;
export declare function parseAppPathRoutes(json: unknown): Record<string, string>;
export declare function routeChunks(
  pages: Readonly<Record<string, readonly string[]>>,
  routes: Readonly<Record<string, string>>,
): { pages: RouteChunks[]; handlers: string[] };
export declare function gzipSize(data: Buffer): number;
export declare function measureBuild(distDir: string): MeasuredBuild;
export declare function notEnforcedReason(route: string, notEnforced?: Readonly<Record<string, string>>): string | null;
export declare function evaluateBudgets(
  measured: { routes: readonly { route: string; jsBytes: number }[]; cssBytes: number; editorBytes?: number },
  budgets?: Budgets,
  notEnforced?: Readonly<Record<string, string>>,
): BudgetResult;
export declare function formatReport(
  result: BudgetResult,
  meta: { buildId: string; handlers: readonly string[] },
): string;
