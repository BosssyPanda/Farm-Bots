/** Types for mocks.mjs (the mock register). Keep in step with the implementation. */

export interface FixtureEntry {
  /** Repo-relative posix path of the data file. */
  path: string;
  label: string;
  removedBy: string;
  provenance: string;
  /** sha256 of the data file, 64 lowercase hex characters. */
  sha256: string;
  bytes: number;
}

export interface SidecarFields {
  label: string;
  removedBy: string;
  provenance: string;
  sha256: string;
}

export interface FixtureScan {
  dataFiles: string[];
  sidecars: string[];
  problems: string[];
}

export interface FixtureCheck {
  entries: FixtureEntry[];
  /** Human-readable problems, each starting with the offending path. Empty when every fixture is valid. */
  problems: string[];
}

export declare const FIXTURE_ROOTS: readonly string[];
export declare const REGISTER_PATH: string;
export declare const SIDECAR_SUFFIX: string;
export declare const SIDECAR_FIELDS: readonly string[];
export declare const IGNORED_NAMES: readonly string[];

export declare function sha256Hex(data: Buffer | string): string;
export declare function scanFixtures(repoRoot: string, roots?: readonly string[]): FixtureScan;
export declare function validateSidecar(
  json: unknown,
  dataSha: string,
  sidecarPath: string,
): { fields: SidecarFields | null; problems: string[] };
export declare function checkFixtures(repoRoot: string, roots?: readonly string[]): FixtureCheck;
export declare function renderRegister(entries: readonly FixtureEntry[], roots?: readonly string[]): string;
