/*
 * The registry of the shipped catalog. Imports the slim generated registry (no lesson text, so the client
 * bundle stays small), so `npm run content:gen` must have run (`prebuild` and `engine:build` run it). Kept apart
 * from registry.ts so the reducers stay pure and testable with any catalog.
 */

import registryData from "@/lib/content/registry.generated.json";
import sqlRegistry from "@/lib/content/sql/registry.generated.json";
import { buildSqlRegistry } from "@/lib/runtimes/sql/progress";
import type { ConceptRegistry } from "./registry";

// `steps` is each concept's step ids in walk order (content/islands/<island>/concepts/<code>/concept.json), which feeds stepsOf.
// The database topics (lib/content/sql/registry.generated.json: ids and IB codes only) join their island: the save knows their steps and challenges.
export const catalogRegistry: ConceptRegistry = buildSqlRegistry(registryData, registryData.steps, sqlRegistry.islands);
