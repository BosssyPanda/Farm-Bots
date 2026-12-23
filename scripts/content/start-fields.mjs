// The field each challenge's shown test starts on, for the challenges where Bossy acts (2026-12-24: "Swap the crops on the first 2 tiles"
// opened on an empty field). The engine makes the case (ObjectiveChecks.makeVisibleCase); content:verify writes what stands on its field to
// content/islands/<island>/start-fields.lock.json, never a hand; content:gen gives it to the challenge screens, which show it before Run.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const START_FIELDS_FILE = "start-fields.lock.json";
const VERSION = 1;

const pathOf = (root, island) => join(root, "content", "islands", island, START_FIELDS_FILE);

/** An island's start fields, {objectiveId: {width, height, crops}}; none while the file has not been made. */
export function readStartFields(root, island) {
  const file = pathOf(root, island);
  if (!existsSync(file)) return {};
  const read = JSON.parse(readFileSync(file, "utf8"));
  if (read.version !== VERSION || typeof read.fields !== "object" || read.fields === null) throw new Error(`content/islands/${island}/${START_FIELDS_FILE} is not a version ${VERSION} file; run npm run content:verify`);
  return read.fields;
}

function render(fields) {
  const rows = Object.entries(fields).map(([id, field]) => `    ${JSON.stringify(id)}: ${JSON.stringify(field)}`);
  return `{\n  "version": ${VERSION},\n  "fields": {\n${rows.join(",\n")}\n  }\n}\n`;
}

/**
 * Writes the start fields the tool reported (records of kind "start") next to the ones of the objectives that did not run, in island.json
 * order; an island without any has no file. Returns the paths that changed.
 */
export function writeStartFields(root, content, records) {
  const made = new Map(records.filter((record) => record.kind === "start").map(({ objective, width, height, crops }) => [objective, { width, height, crops }]));
  const written = [];
  for (const island of content.islands) {
    const kept = readStartFields(root, island.id);
    const fields = {};
    for (const id of island.data.objectives) {
      const field = made.get(id) ?? kept[id];
      if (field !== undefined) fields[id] = field;
    }
    if (Object.keys(fields).length === 0) continue;
    const next = render(fields);
    const file = pathOf(root, island.id);
    if (existsSync(file) && readFileSync(file, "utf8") === next) continue;
    writeFileSync(file, next);
    written.push(`content/islands/${island.id}/${START_FIELDS_FILE}`);
  }
  return written;
}
