# Play lane proof artefacts

Working evidence from the play lane's check runs. The M2 proof pack (`proof/M2/<date>-<sha>/`) is assembled from these folders at the milestone end. Raw screenshots stay local in `*/work/` (ignored by `proof/M2/.gitignore`); one compressed contact sheet per round is committed (coordinator rule, 2026-12-12).

## 2026-12-08 round: design system and dev pages

Captured on 2026-12-08 from a `next build` + `next start` on port 3002 (one headless Chrome, Playwright 1.65.2), on the tree committed as 0d467b1 to ea236a7, before the token fix that follows this commit.

| Check | Result | Evidence |
|---|---|---|
| Playwright | 9 of 9 passed: smoke on `/`, `/dev/playback`, `/dev/ui` and `/dev/world`; `/dev/ui` at 1024, 1440 and 1920 px and the 800 px notice; the Home Farm scene | `contact-2026-12-08.jpg` |
| axe, WCAG 2.2 AA tags, `/dev/ui` at 1024, 1440 and 1920 px | 0 critical, 0 serious, 0 moderate, 0 minor; 45 rules passed at each width | `ui/dev-ui-{1024,1440,1920}-axe.json` |
| axe, `/dev/ui` at 800 px (the narrow-window notice) | 0 critical, 0 serious; 2 moderate: `landmark-one-main` (1) and `region` (2), because the gallery hides its main landmark below 1024 px | `ui/dev-ui-800-notice-axe.json` |

Open item from this round: the narrow-window notice must sit inside a visible main landmark. AppShell (wave 2) keeps `<main>` visible below 1024 px and hides only the game inside it.

## 2026-12-12 round: wave 3 structure and the desktop proof gate

Captured on 2026-12-12 between 22:35 and 22:47 HKT on the tree committed as 3f5411d, from a `next build` + `next start` on port 3002 (one headless Chrome, Playwright 1.65.2, Lighthouse CI 0.17.0). Memory pressure stayed at level 2, so every timing number below is provisional (docs/lanes.md, machine rules).

| Check | Command | Result | Evidence |
|---|---|---|---|
| Lint | `npm run lint` | pass, 0 warnings | |
| Types | `npx tsc --noEmit` | pass | |
| Unit tests | `npx vitest run` | 865 passed in 84 files | |
| Build | `npm run build` | pass | |
| First-load JS, gzip | `npm run budget` | `/title` 131.8 kB (limit 150); `/settings` 135.1, `/island/[id]` 136.8, `/map` 140.0 kB (limit 300); CSS 14.4 kB (limit 35). The 2026-12-12 fix round took `/title` down from 155.8 kB by loading motion's features after hydration | |
| Playwright at 1024, 1440 and 1920 px | `npx playwright test` | 54 passed, 4 failed, 7 skipped (the v1 record and regression specs, which run only behind their opt-in flags). Failures: web-vitals TBT on the three 3D routes (below) and `/` (v1) at 1024 px, which passed when re-run | `contact-2026-12-12.jpg` |
| axe, WCAG 2.2 AA tags | in the smoke, screens and dev-ui specs | 0 critical and 0 serious on every new route and dev page at every width. `/dev/ui` at 800 px: 2 moderate, as on 2026-12-08 (the gallery is not on AppShell). `/` (v1) at 1024 px: 1 serious `color-contrast` in one of two runs; v1 is replaced at cutover and the founder skipped old-game fixes (2026-12-12) | `ui/*-axe.json` |
| Web Vitals under a 4x CPU slowdown | `e2e/qa/vitals.pw.ts` | LCP / INP / CLS / TBT: `/title` 460 ms / 144 ms / 0 / 22 ms; `/settings` 304 / 40 / 0 / 42.9; `/map` 204 / 16 / 0 / **351**; `/island/home-farm` 260 / 56 / 0 / **264.1**; `/island/observatory` 256 / 40 / 0 / **301.7**. TBT is over 200 ms on the 3D routes in both runs | |
| Lighthouse, desktop preset, median of 3 | `npm run perf:lhci` | performance 100, LCP 214-255 ms, CLS 0, TBT 0-7 ms on all four routes. Scripts (all, as the Dec 11 assertion counts them): `/settings` 179,502 B, within 307,200; `/title` **180,636 B** against 153,600; `/map` **456,031 B** and `/island/home-farm` **472,675 B** against 307,200 | reports stay local in `qa/work/lighthouse/` |

Open items from this round:
- **Script-size scope, awaiting the founder.** Every route's first load passes with room (134-143 KB transferred). The approved assertion also counts what loads afterwards: motion's features (29 KB), the pages Next.js prefetches from links (about 17 KB) and, on the 3D routes, the 3D engine (313-334 KB after load; three.js alone is about 191 KB). The coordinator has the question, with a recommended split: first load ≤ 150 / 300 KB, later loads ≤ 400 KB.
- **TBT on the 3D routes** (264-351 ms under the 4x slowdown): the scene setup blocks the main thread. The world-stage wave carries it as an acceptance target.
- The 2026-12-08 landmark item is closed for the app routes (AppShell keeps `<main>` visible below 1024 px); it stays open on `/dev/ui` only.

## 2026-12-13 round: coming-soon islands, the world stage, and the FIXTURE kit on backend's real code

Captured on 2026-12-13 between 01:28 and 01:40 HKT on the tree committed as 9ba44f5, from a `next build` + `next start` on port 3002 (one headless Chrome, Playwright 1.65.2, Lighthouse CI 0.17.0). Memory pressure was level 1 for the build and level 2 afterwards, so every timing number below is provisional.

What this round covers:
- Founder ruling "Locked, 'coming soon'": all 9 islands show on the map locked, with a "Coming soon" tag. `/island/<id>` shows a coming-soon card over the map scene. The placeholder island scenes appear only on `/dev/island/<id>`, which answers 404 in production.
- The world fills the window: one 3D stage, kept across map and island, behind every screen.
- Runs go through backend's real RunController, save store and reducer (handoff 4, m1-foundation 8b037fd) behind a fixture transport. Progress shown on the map and island screens comes from that save store, which lives in memory by ruling.

| Check | Command | Result | Evidence |
|---|---|---|---|
| Lint / types / unit tests | `npm run lint`, `npx tsc --noEmit`, `npx vitest run` | pass / 0 errors / 1,501 tests in 108 files | |
| Build + first-load JS, gzip | `npm run build`, `npm run budget` | pass. `/title` 137.1 kB (limit 150); `/settings` 140.7, `/island/[id]` 176.7, `/map` 181.4 kB (limit 300); CSS 15.2 kB (limit 35). `/map` and `/island` grew by about 37 kB because the save store, reducer and contract now load with them | |
| Playwright at 1024, 1440 and 1920 px | `npx playwright test` | 65 passed, 2 failed, 7 skipped (the opt-in v1 record specs). Both failures are the v1 page's intermittent `color-contrast` hit at 1024 and 1920 px: 4 failures in 13 runs since 2026-12-12, already present before this round's layout change. axe reports 54 incomplete contrast checks there (text over the old animated scene). v1 is replaced at cutover, and the founder skipped old-game fixes | `contact-2026-12-13.jpg` |
| axe, WCAG 2.2 AA tags | in the smoke, screens and dev-ui specs | 0 critical and 0 serious on every new route at every width. The map labels' accessible names keep the visible words, for example "Home Farm, Coming soon, 0 of 12 concepts done" | |
| Clicks reach the world | `e2e/ui/screens.pw.ts` (a 96 px pointer-probe grid) | no covered points on `/map`, `/island/home-farm` or `/dev/island/home-farm` | |
| Web Vitals under a 4x CPU slowdown | `e2e/qa/vitals.pw.ts` | first run, all under budget. LCP / INP / CLS / TBT: `/title` 76 ms / 8 ms / 0 / 39 ms; `/settings` 100 / 16 / 0 / 33.8; `/map` 84 / 8 / 0 / 94; `/island/home-farm` 88 / 8 / 0 / 97; `/island/observatory` 100 / 8 / 0 / 96.1. Reported only: `/dev/island/home-farm` 124 / 8 / 0.0029 / 80 | |
| Lighthouse, desktop preset, median of 3 | `npm run perf:lhci` | performance 100, LCP 246-248 ms, CLS 0, TBT 0 on all four routes. Scripts, first load + later loads: `/title` 139,934 + 87,757 = 227,691 B; `/settings` 143,396 + 83,489 = 226,885 B; `/map` 184,985 + 318,777 = 503,762 B; `/island/home-farm` 180,294 + 325,984 = 506,278 B. The Dec 11 all-scripts assertion fails on `/title`, `/map` and `/island`. Under the recommended split (first load ≤ 150 / 300 KB, later loads ≤ 400 KB) every route passes | reports stay local in `qa/work/lighthouse/` |

Open items from this round:
- **Script-size scope** still awaits the founder's ruling. `/title`'s later loads grew from 49 to 88 KB because Next.js now prefetches the map's larger first load.
- **TBT on the 3D routes:** fixed by [world]'s wave 4. The routes measured 264-351 ms on 2026-12-12 and 94-97 ms now, on the first run. The blocky port will replace these scenes, and its plan builds the island in a Web Worker for the same reason.
- **Personal bests:** SaveV2 has no field for them, so the results card shows none until backend answers (asked 2026-12-13).
- **The v1 page's contrast flake:** proposed for [qa]'s next wave as report-only for `/`, matching how the budget treats it.
