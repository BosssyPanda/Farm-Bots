// node scripts/loading/shoot.mjs <webshot binary> <base url> <island id|all> [wait seconds]
// Makes the pictures of the island's loading page (order loading-v2) from the live 3D of a running dev server (or a build made with
// NEXT_PUBLIC_MAP_HANDS=1): public/loading/<island>/{island.webp, bossy.webp, ids.png, meta.json}. Run it again when an island changes.
// Needs ImageMagick (magick) for the conversions. The window is the reference size, so the picture is 1536 x 960 CSS pixels.
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync, readFileSync, statSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [webshot, base, which, waitArg] = process.argv.slice(2);
if (!webshot || !base || !which) {
  console.error("usage: node scripts/loading/shoot.mjs <webshot> <base url> <island|all> [wait seconds]");
  process.exit(2);
}
const ISLANDS = ["home-farm", "market-town", "clockwork-workshop", "harbor-warehouse", "archive-tower", "signal-lighthouse", "windmill-works", "hedge-maze", "observatory"];
const wait = Number(waitArg ?? 40) * 1000;
const pick = which === "all" ? ISLANDS : [which];
const work = join(tmpdir(), "loading-shoot");
mkdirSync(work, { recursive: true });

const allSky = {};
for (const id of pick) {
  const job = join(work, `${id}.json`);
  const steps = [
    { wait, js: `const c=document.querySelectorAll('canvas').length; return typeof window.__shot+' canvases '+c` },
    { js: `const r = await window.__shot(); return 'SHOT|' + JSON.stringify(r)` },
  ];
  writeFileSync(job, JSON.stringify({ url: `${base}/island/${id}`, width: 1536, height: 960, ready: "document.readyState==='complete'", timeout: 300, steps }));
  const out = spawnSync(webshot, [job], { encoding: "utf8", maxBuffer: 1 << 29 }).stdout ?? "";
  const line = out.split("\n").find((l) => l.includes("SHOT|"));
  if (!line) {
    console.error(id, "no picture:", out.slice(-400));
    process.exit(1);
  }
  const shot = JSON.parse(JSON.parse(line).value.slice(5));
  const dir = join("public", "loading", id);
  mkdirSync(dir, { recursive: true });
  const save = (name, url) => writeFileSync(join(work, name), Buffer.from(url.split(",")[1], "base64"));
  save(`${id}-island.png`, shot.island);
  save(`${id}-bossy.png`, shot.bossy);
  save(`${id}-ids.png`, shot.ids);
  save(`${id}-big.png`, shot.bossyBig);
  save(`${id}-clouds.png`, shot.clouds);
  // Down to the reference size (a retina canvas is bigger), the island and Bossy as webp with alpha, the ids as 8-bit gray with no smoothing.
  const size = "1536x960!";
  execFileSync("magick", [join(work, `${id}-island.png`), "-resize", size, "-define", "webp:alpha-quality=90", "-quality", "86", join(dir, "island.webp")]);
  execFileSync("magick", [join(work, `${id}-ids.png`), "-filter", "point", "-resize", size, "-alpha", "off", "-colorspace", "Gray", "-type", "Grayscale", "-depth", "8", `PNG:${join(dir, "ids.png")}`]);
  // Bossy is cropped to what is drawn.
  execFileSync("magick", [join(work, `${id}-bossy.png`), "-resize", size, "-trim", "+repage", "-define", "webp:alpha-quality=90", "-quality", "88", join(dir, "bossy.webp")]);
  // The real cloud blocks of the sky, and Bossy 3.5 times as big (trimmed; his box says where his feet are in the file).
  execFileSync("magick", [join(work, `${id}-clouds.png`), "-resize", size, "-define", "webp:alpha-quality=85", "-quality", "80", join(dir, "clouds.webp")]);
  execFileSync("magick", [join(work, `${id}-big.png`), "-resize", size, "-trim", "+repage", "-define", "webp:alpha-quality=90", "-quality", "90", join(dir, "bossy-big.webp")]);
  const bigSize = execFileSync("magick", [join(dir, "bossy-big.webp"), "-format", "%w %h", "info:"], { encoding: "utf8" }).trim().split(" ").map(Number);
  const trim = execFileSync("magick", [join(work, `${id}-bossy.png`), "-resize", size, "-format", "%@", "info:"], { encoding: "utf8" }).trim();
  const m = /(\d+)x(\d+)\+(\d+)\+(\d+)/.exec(trim);
  const k = 1536 / shot.width;
  const meta = { id, width: 1536, height: 960, groups: shot.meta.groups, bossyBox: m ? [Number(m[3]), Number(m[4]), Number(m[1]), Number(m[2])] : null, bossyFeet: shot.meta.bossyFeet.map((v) => Math.round(v * k)), sky: shot.meta.sky, bossyBig: { width: bigSize[0], height: bigSize[1], zoom: shot.meta.zoom } };
  writeFileSync(join(dir, "meta.json"), JSON.stringify(meta));
  const kb = (f) => Math.round(statSync(join(dir, f)).size / 1024);
  console.log(JSON.stringify(shot.meta.box)); console.log(id, `groups ${meta.groups}`, `island ${kb("island.webp")} KB`, `ids ${kb("ids.png")} KB`, `bossy ${kb("bossy.webp")} KB`);
  rmSync(job);
  allSky[id] = shot.meta.sky;
}
if (which === "all") writeFileSync("components/world/stage/loadingSky.json", JSON.stringify(allSky, null, 1) + "\n");
