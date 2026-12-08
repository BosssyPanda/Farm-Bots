# M2.1 baseline: v1 as shipped, before any runtime change

The reference every M2 change is compared against. Captured on bootstrap commit 1,
which adds only test devDependencies, so the page is exactly `develop` at `cd23123`.

| | |
|---|---|
| Base | `cd23123` (origin/develop), three 0.184.0, Next 15.5.29, React 19 |
| Captured | 2026-12-07, 14:27-14:30 UTC (axe re-run 14:32 UTC) |
| Browser | Installed Google Chrome 158 through Playwright 1.65.2 (`channel: "chrome"`), headless, 1 worker |
| Server | `next build`, then `next start -p 3001` (never `next dev`) |
| Machine | Apple M2, 8 GB, fanless. Memory pressure level 2 for the whole run, 7.0-9.1 GB swap in use, no quiet window |

## Results

| Layer | Command | Result | Evidence |
|---|---|---|---|
| Build | `npm run build` | Pass. Compiled in 9.1 s. `/` 110 kB, first load 213 kB; 103 kB shared by all routes | [next-build.txt](next-build.txt) |
| Screens | `npx playwright test e2e/qa/baseline.pw.ts` | Pass. 1024×768, 1440×900 and 1920×1080, each captured twice with motion frozen, plus one natural capture | [screens/](screens/) |
| Noise floor | same | Pass. Two captures differ in at most 0.001 % of pixels (budget ≤ 0.5 %) | table below; `baseline.json` → `viewports[].noise` |
| Console | same | 0 errors and 0 uncaught exceptions at all three widths | `baseline.json` → `viewports[].consoleErrors` |
| Accessibility | same, `-g accessibility` (axe 4.14.1, default rule set: 96 rules, 67 WCAG A/AA plus 29 best-practice) | 0 violations. 33 rules pass. 3 rules (74 elements) axe could not decide | `baseline.json` → `axe` |
| Network | same | One third-party origin: `cdn.jsdelivr.net` (v1 loads the Monaco editor from it) | `baseline.json` → `thirdPartyOrigins` |
| Load metrics (provisional) | same, 1440×900, 4× CPU slowdown | FCP 1,100 ms · LCP 1,740 ms · CLS 0 · TBT 4,052 ms · worst interaction 744 ms (2 interactions) | `baseline.json` → `cwv` |
| Frame time (provisional) | same, 1440×900 at 2× pixel ratio, 5 s | p50 33.3 ms (30 fps) · p95 50.0 ms · max 50.1 ms over 156 frames | `baseline.json` → `frameTime` |

### Noise floor

Each width was captured twice in fresh browser contexts with `Math.random` seeded
(mulberry32, seed `0x2f6b1d3a`), a fixed 60 Hz frame clock and reduced motion, which
freezes v1's day-night cycle. A pixel counts as changed when any colour channel moves
by more than 16 of 255.

| Width | Pixels | Changed in any bit | Changed by > 16/255 |
|---|---:|---:|---:|
| 1024×768 | 786,432 | 279,912 (35.6 %) | 0 (0 %) |
| 1440×900 | 1,296,000 | 693,993 (53.5 %) | 0 (0 %) |
| 1920×1080 | 2,073,600 | 1,359,466 (65.6 %) | 26 (0.001 %) |

Most pixels differ by a level or two between captures: v1's ambient-occlusion and bloom
passes jitter the lowest bits even with seeded randomness. That jitter is invisible, so
the 16/255 threshold is the comparison used from here on. Bootstrap commit 2 (three
0.184.0 → 0.187.x) passes when its 1440 px capture stays within this floor against
`work/v1-1440-run1.png`, with 0 console errors. It does not: see the bootstrap commit 2
section below.

Why the freeze is needed: v1 places scenery with `Math.random`, and an FPS probe drops
ambient occlusion and god rays when the first 1.5 s run below 45 fps, so an unpinned
capture depends on machine load. The `*-motion.jpg` files are natural captures with
motion on, for reference only.

### What these numbers do not cover

- **Provisional performance.** Load metrics and frame time were taken at memory pressure
  level 2 (swap-ins 47 MB/s at the start), outside an announced quiet window. They are
  re-measured in a quiet window at V1 before anything is compared against them.
- **Method.** These load metrics come from raw `PerformanceObserver` entries. Founder
  ruling 2026-12-07: from the V1 re-measure on, LCP, INP and CLS come from `web-vitals`
  6.2.3 and TBT from the summed long-task time, in headless Chrome with a 4× CPU slowdown;
  Lighthouse is not used. TBT here sums long-task time over 50 ms from first paint to the
  end of the script (about 6 s), so it is not Lighthouse's TBT. "Worst interaction" is
  the longest event among 2 scripted inputs (a click into the editor, the End key): a lab
  proxy, not field INP.
- **axe could not decide** on `color-contrast` (56 elements: text over translucent panels
  and the 3D canvas), `label-content-name-mismatch` (16) and `aria-prohibited-attr` (2).
  These need a human check. The M2 cockpit replaces these panels.

## v1 defects visible in the screens

Recorded so they are not mistaken for regressions later:

- 1024 px: the editor panel cuts off its Reset farm and Run buttons, the Inspector runs
  off the bottom of the window, and the side panels cover most of the island.
- All widths: the crop counter under the top-right toolbar overlaps the toolbar buttons.

## Bootstrap commit 2: three 0.184.0 → 0.187.0

**The pre-registered rule fails. Founder ruling, 2026-12-07: keep 0.187.0.** For v1 the
only rendering change in this commit is three itself. React stays at 19.2.7, and the new
packages (React Three Fiber, drei, postprocessing, Tailwind, zustand and the rest) are not
imported by v1 yet. The route table is byte-identical to [next-build.txt](next-build.txt),
shared chunk hashes included.

| Check | Rule, fixed before the run | Result |
|---|---|---|
| Same seed, 1440×900 | Pixels changed by > 16/255 within the noise floor (0), and 0 console errors | **Fail.** 75,896 px (5.86 %) changed. 0 console errors |
| Alignment sweep | The best of 13 captures, random sequence shifted by 0-12 draws, within max(noise floor, 2 × period floor) = 8,728 px | **Fail.** Best is a 3-draw shift: 74,249 px |

Four runs of the same-seed comparison gave 75,895 to 75,950 px. A second full sweep
repeated every row within 113 px. 0.187.0 has run-to-run noise that 0.184.0 did not have
at this width: two same-seed captures 17 minutes apart differ in 26 px.

### Why a plain pixel diff cannot settle it

v1 scatters its wheat, dust motes and hanging roots with `Math.random`. three takes 4
values from the same sequence for every object ID it creates. 0.187.0 consumes the
sequence differently from 0.184.0, so the same seed scatters every stalk somewhere else.
The call site was not pinned; `MathUtils.generateUUID` itself is unchanged. On the 0.187.0
build alone, shifting the sequence by 1-11 draws changes 72,905-76,598 px, the same size as
the bump. Only shifts of 3 and 12 draws keep the arrangement (4,364 and 1,488 px), and no
shift from 0 to 12 lines the two builds up.

| Draws skipped | Changed vs 0.184.0 | Changed vs 0.187.0, unshifted |
|---:|---:|---:|
| 0 | 75,896 | – |
| 1 | 76,532 | 76,085 |
| 2 | 75,288 | 75,249 |
| 3 | 74,249 | 4,364 |
| 4 | 75,622 | 75,242 |
| 5 | 75,187 | 76,598 |
| 6 | 74,379 | 76,051 |
| 7 | 76,323 | 74,784 |
| 8 | 76,312 | 75,149 |
| 9 | 76,628 | 74,315 |
| 10 | 77,963 | 73,779 |
| 11 | 78,231 | 72,905 |
| 12 | 75,825 | 1,488 |

[screens/v1-1440-three-bump.jpg](screens/v1-1440-three-bump.jpg): 0.184.0, 0.187.0 with the
same seed, 0.187.0 with the best shift, and that shift's changed pixels in red.

### After the rule failed: where and how the frame changed

`scripts/qa/three-bump-mask.mjs` analyses the saved captures. It is informative only, not a
pass rule. Output: [three-bump-mask.json](three-bump-mask.json).

**Where.** The placement mask is every pixel that any of the 12 shifts changes on 0.187.0,
grown by 2 px: 138,599 px, 10.69 % of the frame, all on the island. 75,635 of the bump's
75,896 changed pixels (99.66 %) fall inside it. The other 261 are hanging roots under the
platform, which v1 also places with `Math.random` (`components/IslandFarm.tsx:985-989`).
A genuine reshuffle leaves 0-495 px (median 6) outside a mask built from the other 11
shifts; the bump leaves 261-308.
[screens/v1-1440-three-bump-mask.jpg](screens/v1-1440-three-bump-mask.jpg) marks the mask in
slate, the bump inside it in amber and outside it in red.
[screens/v1-1440-three-bump-outside.jpg](screens/v1-1440-three-bump-outside.jpg) enlarges
the three largest outside clusters 3×, 0.184.0 left and 0.187.0 right.

**How bright.** This check came after the founder's ruling and corrects the picture the
ruling was based on. Inside the placement mask (the wheat field and the island edges),
every 0.187.0 capture is darker than 0.184.0, and no rearrangement closes the gap:

| Scenery area (placement mask) | 0.184.0 | 0.187.0 |
|---|---|---|
| Mean luma, 0-255 | 115.18 (both runs) | 113.43-114.08 (13 captures) |
| Colour histogram that differs from 0.184.0 | – | 7.32-8.37 % |
| Colour histogram that differs between two 0.187.0 arrangements | – | 2.36-4.39 % (55 pairs) |

The gap, 1.10-1.75 luma levels (1.0-1.5 % darker), is larger than the whole spread between
0.187.0 arrangements (0.65). So 0.187.0 renders v1's wheat field and island edges slightly
darker: a rendering change, not placement. Outside the mask (sky and UI panels) the mean
colour moves by at most 0.013/255 (R −0.002, G +0.006, B +0.013), against ±0.002 between
two 0.184.0 runs. Over the whole frame, the largest channel-mean shift is 0.140/255
(genuine reshuffles: 0.030-0.077) and 1.36 % of the colour histogram moves (reshuffles:
0.58-0.74 %). No 32 px block moves further than reshuffles move one: largest 17.4/255,
reshuffles 13.2-29.4.

**Cause: not pinned.** Ruled out:

- v1's FPS probe. 0.187.0's `THREE.Clock` still reads `performance.now()`, which the test
  pins to 60 fps, so ambient occlusion stays on.
- A renamed ambient-occlusion setting. 0.187.0's GTAOPass still honours `blendIntensity`,
  which v1 sets to 0.6.

v1 also renders with PCF soft shadows, ACES Filmic tone mapping, a RoomEnvironment map,
bloom and an OutputPass. Comparing their 0.184.0 source needs a package download, which
needs the founder's yes.

### Ruling and residual risk

- **Ruling.** Founder ruling, 2026-12-07: keep 0.187.0, made on the pixel and placement
  evidence. The brightness finding came later; it goes to the founder with the same
  recommendation, keep 0.187.0. v1's island is replaced in M2, and pinning 0.184.0 would
  only move the same change onto the new world, which is built and checked on 0.187.0.
- **Acceptance line not met as written.** The lane map's "After the bump, the 1440 px diff
  stays within the noise floor with 0 console errors" holds only for the console part.
- **v1 now renders its island 1.0-1.5 % darker than these screens.** From here on, v1 is
  compared only with 0.187.0 captures (the planned `e2e/qa/v1-reference.pw.ts`), never with
  the 0.184.0 screens above.
- **0.187.0 noise.** Same-seed captures differ by up to 26 px at 1440 px, so a noise floor
  taken from two runs can be too tight.
- **Below resolution.** A change smaller than these checks resolve, inside the area random
  placement also changes, cannot be ruled out.

## Files

- `screens/v1-<width>.jpg`: the frozen capture (JPEG, quality 80). `v1-<width>-motion.jpg`: natural capture.
- `baseline.json`: every number above, the machine state at start and end, and a log of partial re-runs.
- `next-build.txt`: the v1 route table.
- `three-bump.json`: the bootstrap commit 2 check, its pre-registered rule, the sweep and the machine state.
- `three-bump-mask.json`: the post-hoc placement, colour and scenery analysis.
- `screens/v1-1440-three-bump.jpg`, `-mask.jpg`, `-outside.jpg`: the commit 2 composites.
- `work/`: raw PNGs (26 MB), git-ignored. The 0.184.0 captures cannot be regenerated after
  the bump without reinstalling 0.184.0, so they go into the M2 release zip with the other
  heavy artefacts.

## Heavy-job costs (first run of each kind, `/usr/bin/time -l`)

| Job | Wall time | Largest single-process RSS |
|---|---:|---:|
| `next build` (v1) | 33.0 s | 690 MB |
| Baseline spec, 4 tests | 210.9 s | 338 MB |
| Baseline spec, axe test only | 54.5 s | 290 MB |
| `next build` (commit 2, warm cache) | 21.0 s | 536 MB |
| Three-bump spec, 13 captures | 188.1 s | 352 MB |
| `three-bump-mask.mjs` | 1.8 s | 210 MB |

## Reproduce

```bash
npm run build
FB_RECORD_BASELINE=1 lockf -k -t 1800 /Users/ps/Developer/.farm-bots-heavy.lock npx playwright test e2e/qa/baseline.pw.ts
```

The bootstrap commit 2 check, on 0.187.0, with the baseline's `work/` captures in place:

```bash
npm run build
FB_THREE_BUMP=1 lockf -k -t 1800 /Users/ps/Developer/.farm-bots-heavy.lock npx playwright test e2e/qa/three-bump.pw.ts
node scripts/qa/three-bump-mask.mjs
```

The spec writes its files and then fails by design, because the rule is not met. Both
specs are skipped unless their flag is set (`FB_RECORD_BASELINE=1`, `FB_THREE_BUMP=1`), so
`npm run qa:e2e` never overwrites this record: a rerun after the bump would replace the
0.184.0 captures, which cannot be regenerated.

Check the memory gate first (pressure level 1, or 2 with swap-ins under 20 MB/s). Set
`FB_QUIET_WINDOW=1` only during a quiet window the other lanes were told about. A partial
run (`-g <test name>`) replaces only its own section of `baseline.json` and logs itself
under `reruns`.
