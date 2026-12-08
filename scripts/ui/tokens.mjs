/**
 * npm run ui:tokens: writes lib/design/theme.generated.css (the Tailwind @theme)
 * from lib/design/tokens.json.
 *
 *   --check          compare instead of writing; exit 1 when the file is stale
 *   --tokens <file>  read another tokens file (used by the drift test)
 *   --out <file>     write or check another stylesheet (used by the drift test)
 *
 * Exit codes: 0 written or up to date, 1 stale, 2 bad arguments or bad tokens.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { deriveTheme, renderThemeCss } from "../../lib/design/theme.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const DEFAULT_TOKENS = path.join(ROOT, "lib", "design", "tokens.json");
const DEFAULT_OUT = path.join(ROOT, "lib", "design", "theme.generated.css");
const EXIT_STALE = 1;
const EXIT_USAGE = 2;

function parseArgs(argv) {
  const options = { check: false, tokens: DEFAULT_TOKENS, out: DEFAULT_OUT };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--check") options.check = true;
    else if (arg === "--tokens" || arg === "--out") {
      const value = argv[i + 1];
      if (!value) throw new Error(`${arg} needs a file path`);
      options[arg.slice(2)] = path.resolve(value);
      i += 1;
    } else throw new Error(`unknown argument "${arg}"`);
  }
  return options;
}

function firstDifference(expected, actual) {
  const want = expected.split("\n");
  const have = actual.split("\n");
  const line = want.findIndex((text, index) => text !== have[index]);
  const at = line === -1 ? want.length : line;
  return `line ${at + 1}: expected ${JSON.stringify(want[at] ?? "<end>")}, found ${JSON.stringify(have[at] ?? "<end>")}`;
}

function readCurrent(file) {
  try {
    return readFileSync(file, "utf8");
  } catch (error) {
    if (error && error.code === "ENOENT") return null;
    throw error;
  }
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  const tokens = JSON.parse(readFileSync(options.tokens, "utf8"));
  const css = renderThemeCss(deriveTheme(tokens));
  const relativeOut = path.relative(ROOT, options.out);
  if (!options.check) {
    writeFileSync(options.out, css);
    process.stdout.write(`ui:tokens wrote ${relativeOut} (${css.length} bytes)\n`);
    return 0;
  }
  const current = readCurrent(options.out);
  if (current === css) {
    process.stdout.write(`ui:tokens ${relativeOut} is up to date\n`);
    return 0;
  }
  const reason = current === null ? "file is missing" : firstDifference(css, current);
  process.stderr.write(`ui:tokens ${relativeOut} is stale (${reason}); run npm run ui:tokens\n`);
  return EXIT_STALE;
}

try {
  process.exitCode = main();
} catch (error) {
  process.stderr.write(`ui:tokens failed: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = EXIT_USAGE;
}
