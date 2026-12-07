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
| Accessibility | same, `-g accessibility` (axe 4.14.1, default WCAG 2 A/AA rule set) | 0 violations. 33 rules pass. 3 rules (74 elements) axe could not decide | `baseline.json` → `axe` |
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
`work/v1-1440-run1.png`, with 0 console errors.

Why the freeze is needed: v1 places scenery with `Math.random`, and an FPS probe drops
ambient occlusion and god rays when the first 1.5 s run below 45 fps, so an unpinned
capture depends on machine load. The `*-motion.jpg` files are natural captures with
motion on, for reference only.

### What these numbers do not cover

- **Provisional performance.** Load metrics and frame time were taken at memory pressure
  level 2 (swap-ins 47 MB/s at the start), outside an announced quiet window. They are
  re-measured in a quiet window at V1 before anything is compared against them.
- **Method.** Load metrics come from raw `PerformanceObserver` entries until the founder
  rules on the method. TBT here sums long-task time over 50 ms from first paint to the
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

## Files

- `screens/v1-<width>.jpg`: the frozen capture (JPEG, quality 80). `v1-<width>-motion.jpg`: natural capture.
- `baseline.json`: every number above, the machine state at start and end, and a log of partial re-runs.
- `next-build.txt`: the v1 route table.
- `work/`: raw PNG pairs and diff images, git-ignored, kept for the commit 2 comparison.

## Heavy-job costs (first run of each kind, `/usr/bin/time -l`)

| Job | Wall time | Largest single-process RSS |
|---|---:|---:|
| `next build` (v1) | 33.0 s | 690 MB |
| Baseline spec, 4 tests | 210.9 s | 338 MB |
| Baseline spec, axe test only | 54.5 s | 290 MB |

## Reproduce

```bash
npm run build
lockf -k -t 1800 /Users/ps/Developer/.farm-bots-heavy.lock npx playwright test e2e/qa/baseline.pw.ts
```

Check the memory gate first (pressure level 1, or 2 with swap-ins under 20 MB/s). Set
`FB_QUIET_WINDOW=1` only during a quiet window the other lanes were told about. A partial
run (`-g <test name>`) replaces only its own section of `baseline.json` and logs itself
under `reruns`.
