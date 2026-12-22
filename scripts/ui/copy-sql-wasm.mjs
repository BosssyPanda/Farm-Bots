#!/usr/bin/env node
/**
 * Self-hosted sql.js wasm (AGENTS.md 5.7): copies node_modules/sql.js/dist/sql-wasm.wasm to public/sql/sql-wasm.wasm so the
 * database worker loads it from our own site, never from another one (lib/runtimes/sql/browser.ts, WASM_URL).
 * Idempotent: skips when public/sql/VERSION already names the installed version. Runs from predev and prebuild.
 * public/sql/ is git-ignored apart from its .gitignore.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const pkgPath = path.join(root, "node_modules", "sql.js", "package.json");
if (!existsSync(pkgPath)) {
  console.error("copy-sql-wasm: sql.js is not installed (run npm install)");
  process.exit(1);
}
const { version } = JSON.parse(readFileSync(pkgPath, "utf8"));
const src = path.join(root, "node_modules", "sql.js", "dist", "sql-wasm.wasm");
if (!existsSync(src)) {
  console.error(`copy-sql-wasm: sql.js ${version} has no dist/sql-wasm.wasm`);
  process.exit(1);
}
const destDir = path.join(root, "public", "sql");
const dest = path.join(destDir, "sql-wasm.wasm");
const stamp = path.join(destDir, "VERSION");
const current = existsSync(stamp) ? readFileSync(stamp, "utf8").trim() : "";
if (current === version && existsSync(dest)) {
  console.log(`copy-sql-wasm: public/sql already holds sql.js ${version}`);
  process.exit(0);
}
mkdirSync(destDir, { recursive: true });
copyFileSync(src, dest);
writeFileSync(stamp, `${version}\n`);
writeFileSync(path.join(destDir, ".gitignore"), "*\n!.gitignore\n");
console.log(`copy-sql-wasm: copied sql.js ${version} wasm to public/sql`);
