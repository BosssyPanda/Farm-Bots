// node scripts/loading/names.mjs <webshot binary> <base url>
// Draws the 9 island names for the loading page's sign with the game's own Fredoka (lib/ui/font-files, loaded into the page as a FontFace), sharp at 2x:
// public/loading/<island>/name.webp. Needs a running game (production build or dev server) and ImageMagick.
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [webshot, base] = process.argv.slice(2);
const NAMES = { "home-farm": "Home Farm", "market-town": "Market Town", "clockwork-workshop": "Clockwork Workshop", "harbor-warehouse": "Harbor Warehouse", "archive-tower": "Archive Tower", "signal-lighthouse": "Signal Lighthouse", "windmill-works": "Windmill Works", "hedge-maze": "Hedge Maze", observatory: "Observatory" };
const font = readFileSync(join("lib", "ui", "font-files", "fredoka-latin.woff2")).toString("base64");
const js = `
const bytes = Uint8Array.from(atob('${font}'), (c) => c.charCodeAt(0));
const face = new FontFace('FbName', bytes.buffer, { weight: '300 700' });
await face.load(); document.fonts.add(face);
const family = 'FbName';
const out = {};
for (const [id, name] of Object.entries(${JSON.stringify(NAMES)})) {
  const c = document.createElement('canvas'); const x = c.getContext('2d');
  const px = 120; x.font = '700 ' + px + 'px "' + family + '"';
  // Room for the letter spacing set below and for the last letter's round edge; the empty rest is trimmed off afterwards.
  const w = Math.ceil(x.measureText(name).width) + 2 * name.length + 40;
  c.width = w; c.height = Math.round(px * 1.25);
  x.font = '700 ' + px + 'px "' + family + '"'; x.textBaseline = 'middle'; x.letterSpacing = '2px';
  x.fillStyle = '#faf4e6'; x.fillText(name, 20, c.height / 2);
  out[id] = c.toDataURL('image/png');
}
return 'NAMES|' + JSON.stringify(out);`;
const work = join(tmpdir(), "loading-names");
mkdirSync(work, { recursive: true });
const job = join(work, "job.json");
writeFileSync(job, JSON.stringify({ url: `${base}/island/home-farm`, width: 1440, height: 900, ready: "document.readyState==='complete'", timeout: 120, steps: [{ wait: 9000, js }] }));
const out = spawnSync(webshot, [job], { encoding: "utf8", maxBuffer: 1 << 28 }).stdout ?? "";
const line = out.split("\n").find((l) => l.includes("NAMES|"));
if (!line) { console.error("no names:", out.slice(-300)); process.exit(1); }
const all = JSON.parse(JSON.parse(line).value.slice(6));
for (const [id, url] of Object.entries(all)) {
  const png = join(work, `${id}.png`);
  writeFileSync(png, Buffer.from(url.split(",")[1], "base64"));
  mkdirSync(join("public", "loading", id), { recursive: true });
  execFileSync("magick", [png, "-trim", "+repage", "-define", "webp:alpha-quality=100", "-quality", "95", join("public", "loading", id, "name.webp")]);
  console.log(id, execFileSync("magick", ["identify", "-format", "[%w, %h]", join("public", "loading", id, "name.webp")], { encoding: "utf8" }), "(goes into NAME_SIZE, components/world/stage/bootStyle.ts)");
}
