// node scripts/loading/names.mjs <webshot binary> <base url>
// Draws the 9 island names for the loading page's sign with the game's own Fredoka (the font the open page has loaded), sharp at 2x:
// public/loading/<island>/name.webp. Needs a running game (production build or dev server) and ImageMagick.
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [webshot, base] = process.argv.slice(2);
const NAMES = { "home-farm": "Home Farm", "market-town": "Market Town", "clockwork-workshop": "Clockwork Workshop", "harbor-warehouse": "Harbor Warehouse", "archive-tower": "Archive Tower", "signal-lighthouse": "Signal Lighthouse", "windmill-works": "Windmill Works", "hedge-maze": "Hedge Maze", observatory: "Observatory" };
const js = `
const faces = [...document.fonts].filter((f) => /redoka/i.test(f.family) && f.status === 'loaded');
const family = faces.length ? faces[0].family : null;
if (!family) return 'NOFONT ' + [...document.fonts].map((f) => f.family + ':' + f.status).join(',');
const out = {};
for (const [id, name] of Object.entries(${JSON.stringify(NAMES)})) {
  const c = document.createElement('canvas'); const x = c.getContext('2d');
  const px = 120; x.font = '700 ' + px + 'px "' + family + '"';
  const w = Math.ceil(x.measureText(name).width) + 8;
  c.width = w; c.height = Math.round(px * 1.25);
  x.font = '700 ' + px + 'px "' + family + '"'; x.textBaseline = 'middle'; x.letterSpacing = '2px';
  x.fillStyle = '#faf4e6'; x.fillText(name, 4, c.height / 2);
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
  console.log(id, "ok");
}
