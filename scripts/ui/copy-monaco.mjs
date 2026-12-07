#!/usr/bin/env node
/**
 * Self-hosted Monaco (AGENTS.md 6.4): copies node_modules/monaco-editor/min/vs
 * into public/monaco/vs so the editor loads with zero third-party requests
 * (loader.config({ paths: { vs: "/monaco/vs" } })).
 *
 * Idempotent: skips when public/monaco/VERSION already names the installed
 * version. Runs from predev and prebuild. public/monaco/ is git-ignored apart
 * from its .gitignore, which also keeps it out of Tailwind's source scan.
 */
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const pkgPath = path.join(root, "node_modules", "monaco-editor", "package.json");
if (!existsSync(pkgPath)) {
  console.error("copy-monaco: monaco-editor is not installed (run npm install)");
  process.exit(1);
}
const { version } = JSON.parse(readFileSync(pkgPath, "utf8"));
const src = path.join(root, "node_modules", "monaco-editor", "min", "vs");
const destRoot = path.join(root, "public", "monaco");
const dest = path.join(destRoot, "vs");
const stamp = path.join(destRoot, "VERSION");

for (const required of ["loader.js", path.join("editor", "editor.main.js")]) {
  if (!existsSync(path.join(src, required))) {
    console.error(
      `copy-monaco: monaco-editor ${version} has no min/vs/${required} (the AMD build the self-hosted loader needs)`,
    );
    process.exit(1);
  }
}

const current = existsSync(stamp) ? readFileSync(stamp, "utf8").trim() : "";
if (current === version && existsSync(path.join(dest, "loader.js"))) {
  console.log(`copy-monaco: public/monaco/vs already holds monaco-editor ${version}`);
  process.exit(0);
}

rmSync(dest, { recursive: true, force: true });
mkdirSync(destRoot, { recursive: true });
cpSync(src, dest, { recursive: true });
writeFileSync(stamp, `${version}\n`);
console.log(`copy-monaco: copied monaco-editor ${version} to public/monaco/vs`);
