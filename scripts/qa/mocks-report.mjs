#!/usr/bin/env node
/**
 * `npm run mocks:report`: checks every fixture's sidecar and writes the mock
 * register fixtures/MOCKS.generated.md (docs/lanes.md "Mock data").
 * Exit 0: register written. Exit 1: a fixture or sidecar is invalid; each
 * problem is printed and the register is left untouched.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { REGISTER_PATH, checkFixtures, renderRegister } from "./lib/mocks.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

const { entries, problems } = checkFixtures(ROOT);
if (problems.length > 0) {
  process.stderr.write(`mocks:report: ${problems.length} problem(s); ${REGISTER_PATH} not written\n`);
  for (const problem of problems) process.stderr.write(`  ${problem}\n`);
  process.exitCode = 1;
} else {
  const target = path.join(ROOT, REGISTER_PATH);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, renderRegister(entries));
  process.stdout.write(`mocks:report: wrote ${REGISTER_PATH} with ${entries.length} fixture(s)\n`);
}
