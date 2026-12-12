/*
 * The registry of the shipped catalog. Imports the generated file, so `npm run content:gen` must have run
 * (`prebuild` and `engine:build` run it). Kept apart from registry.ts so the reducer stays pure and testable
 * with any catalog.
 */

import catalog from "@/lib/content/catalog.generated.json";
import { type ConceptRegistry, buildRegistry } from "./registry";

export const catalogRegistry: ConceptRegistry = buildRegistry(catalog.objectives);
