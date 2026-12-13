#!/usr/bin/env node
// Compiles and runs the worked example of every new lesson.md and compares what it prints with the lesson's
// Output block (STYLE.md section 3: output comes from execution, never typed by hand).
// Usage: node check-examples.mjs <repoRoot> <javaHome> [--fix] [--only id,id]
// --fix rewrites a lesson's Output block with the real output when they differ (the mismatch is still reported).
// One JVM at a time, small heap. Exit 0 when every example compiles, runs and (after --fix) matches.

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [root, javaHome, ...flags] = process.argv.slice(2);
if (!root || !javaHome) {
  console.error("usage: node check-examples.mjs <repoRoot> <javaHome> [--fix] [--only id,id]");
  process.exit(2);
}
const fix = flags.includes("--fix");
const onlyAt = flags.indexOf("--only");
const only = onlyAt >= 0 ? new Set(flags[onlyAt + 1].split(",")) : null;
const MAX_LINES = 25;
const javac = join(javaHome, "bin", "javac");
const java = join(javaHome, "bin", "java");

// The lessons in the new full format: those with a "### Worked example" part.
const lessons = [];
const islandsDir = join(root, "content", "islands");
for (const island of readdirSync(islandsDir).sort()) {
  const objectives = join(islandsDir, island, "objectives");
  if (!existsSync(objectives)) continue;
  for (const id of readdirSync(objectives).sort()) {
    const file = join(objectives, id, "lesson.md");
    if (!existsSync(file)) continue;
    if (only && !only.has(id)) continue;
    if (readFileSync(file, "utf8").includes("### Worked example")) lessons.push({ island, id, file });
  }
}

let bad = 0;
const scratch = mkdtempSync(join(tmpdir(), "fb-examples-"));
for (const lesson of lessons) {
  const text = readFileSync(lesson.file, "utf8");
  const start = text.indexOf("### Worked example");
  const end = text.indexOf("### Walk through it", start);
  const problems = [];
  if (end < 0) {
    console.log(`${lesson.id}: FAIL no "### Walk through it" after the worked example`);
    bad++;
    continue;
  }
  const section = text.slice(start, end);
  const blocks = [...section.matchAll(/```java\n([\s\S]*?)```/g)].map((match) => match[1]);
  const output = /Output:\s*\n+```text\n([\s\S]*?)```/.exec(section);
  if (blocks.length === 0) problems.push("no java block");
  if (!output) problems.push("no Output text block");
  let lines = 0;
  const files = [];
  for (const block of blocks) {
    // A block is one file, or several files each introduced by a line "// File: Name.java".
    let current = null;
    for (const line of block.replace(/\n+$/, "").split("\n")) {
      const marker = /^\/\/ File: ([A-Z]\w*\.java)\s*$/.exec(line);
      if (marker) {
        current = { name: marker[1], body: "" };
        files.push(current);
        continue;
      }
      if (!current) {
        current = { name: "Example.java", body: "" };
        files.push(current);
      }
      current.body += `${line}\n`;
      lines += 1;
    }
  }
  if (lines > MAX_LINES) problems.push(`example is ${lines} lines (limit ${MAX_LINES})`);
  if (new Set(files.map((file) => file.name)).size !== files.length) problems.push("two blocks with the same file name");
  if (!files.some((file) => file.name === "Example.java")) problems.push("no Example.java");
  let actual = null;
  if (problems.length === 0) {
    const dir = join(scratch, lesson.id);
    const out = join(dir, "out");
    mkdirSync(out, { recursive: true });
    for (const file of files) writeFileSync(join(dir, file.name), file.body);
    const compile = spawnSync(javac, ["-J-Xmx256m", "--release", "17", "-encoding", "UTF-8", "-Xlint:all", "-d", out, ...files.map((file) => join(dir, file.name))], { encoding: "utf8" });
    if (compile.status !== 0) {
      problems.push(`does not compile:\n${(compile.stdout + compile.stderr).trim()}`);
    } else {
      if ((compile.stdout + compile.stderr).trim()) problems.push(`javac warnings:\n${(compile.stdout + compile.stderr).trim()}`);
      const run = spawnSync(java, ["-Xmx64m", "-XX:+UseSerialGC", "-XX:TieredStopAtLevel=1", "-cp", out, "Example"], { encoding: "utf8", timeout: 10000 });
      if (run.status !== 0) {
        problems.push(`does not run (exit ${run.status}${run.signal ? `, ${run.signal}` : ""}):\n${(run.stdout + run.stderr).trim().slice(0, 600)}`);
      } else {
        actual = run.stdout.replace(/\s+$/, "");
        // The same program under the verifier's second locale must print the same text.
        const other = spawnSync(java, ["-Xmx64m", "-XX:+UseSerialGC", "-XX:TieredStopAtLevel=1", "-Duser.language=tr", "-Duser.country=TR", "-cp", out, "Example"], { encoding: "utf8", timeout: 10000 });
        if (other.stdout.replace(/\s+$/, "") !== actual) problems.push("prints different text in a Turkish locale");
      }
    }
  }
  let note = "";
  if (actual !== null && output) {
    const expected = output[1].replace(/\s+$/, "");
    if (expected !== actual) {
      note = ` OUTPUT MISMATCH\n--- lesson says\n${expected}\n--- program prints\n${actual}\n---`;
      if (fix) {
        const fixedSection = section.replace(output[0], output[0].replace(output[1], `${actual}\n`));
        writeFileSync(lesson.file, text.slice(0, start) + fixedSection + text.slice(end));
        note += " (Output block rewritten)";
      } else {
        problems.push("output mismatch");
      }
    }
  }
  if (problems.length > 0) {
    bad++;
    console.log(`${lesson.id}: FAIL ${problems.join("; ")}${note}`);
  } else {
    console.log(`${lesson.id}: ok (${lines} lines)${note}`);
  }
}
rmSync(scratch, { recursive: true, force: true });
console.log(`check-examples: ${lessons.length} lessons, ${bad} failing`);
process.exit(bad === 0 ? 0 : 1);
