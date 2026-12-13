import type { CatalogIsland } from "@/fixtures/engine/first-pass/types";
import type { IslandAvailability, IslandEntry, IslandLook, IslandWorld } from "./registry";

export declare const WORLD_FIELDS_VERSION: 1;
export declare const REGISTRY_VERSION: 1;
export declare const SUPPORTED_CATALOG_VERSION: 1;
export declare const GENERATED_BY: string;
export declare const ISLAND_LOOKS: readonly IslandLook[];
export declare const ISLAND_AVAILABILITIES: readonly IslandAvailability[];
export declare function availabilityOf(look: IslandLook): IslandAvailability;

/** Repo-relative paths: the catalog the registry joins with, the world.json files, the generated output. */
export interface RegistryPaths {
  readonly catalog: string;
  readonly worldDir: string;
  readonly worldFile: string;
  readonly output: string;
}
export declare const REGISTRY_INPUTS: RegistryPaths;

export declare class IslandWorldError extends Error {
  readonly file: string;
  readonly field: string;
  constructor(file: string, field: string, problem: string);
}

export declare class IslandRegistryError extends Error {
  constructor(message: string);
}

export interface WorldFileInput {
  /** Repo-relative path, for error messages. */
  readonly file: string;
  /** The island folder the file sits in; must equal the file's id. */
  readonly folder: string;
  readonly value: unknown;
}

export interface CatalogFileInput {
  readonly file: string;
  readonly value: unknown;
}

export interface RegistryInputs {
  readonly worldFiles: readonly WorldFileInput[];
  readonly catalogFile: CatalogFileInput;
}

export interface IslandRegistry {
  readonly registryVersion: 1;
  readonly generatedBy: string;
  /** The catalog file the islands were joined with. */
  readonly catalog: string;
  readonly catalogVersion: 1;
  /** In unlock order. */
  readonly islands: readonly IslandEntry[];
}

export declare function parseIslandWorld(value: unknown, file?: string, at?: string): IslandWorld;
export declare function parseCatalogIslands(value: unknown, file: string): readonly CatalogIsland[];
export declare function joinIslands(worlds: readonly IslandWorld[], islands: readonly CatalogIsland[]): readonly IslandEntry[];
export declare function buildRegistry(inputs: RegistryInputs): IslandRegistry;
export declare function renderRegistry(registry: IslandRegistry): string;
export declare function parseRegistry(value: unknown, file: string): IslandRegistry;
