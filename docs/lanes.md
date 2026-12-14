# Lanes (M2 Home Farm)

How the M2 work is split between parallel sessions, and the rules that keep them from
colliding. The coordinating session holds the `m2-home-farm` merge token. It merges a lane
PR only when CI is green and every changed path (`gh pr diff --name-only`) sits inside that
lane's globs below. The play lane owns this file; other lanes propose edits by message.

## Lanes and branches

| Lane | Builds | Branch | Base |
|---|---|---|---|
| backend | Engine, runner, content, save and game logic, API routes, specs and docs | `m1-foundation` until M1 reaches `develop`; then `m2-backend`, cut from `m2-home-farm` after reconciliation | `origin/develop` |
| play | UI, 3D world, cursor interaction, QA; the only platform writer on the m2 lineage | `m2-play`; the bootstrap on `chore/m2-bootstrap`, the reconciliation on `chore/m2-reconcile` | `m2-home-farm` |
| art | Blender pipeline, Bossy, the world asset kit, HDRIs, music | `claude/m2-art-efa1a3` | `m2-home-farm` |

`m2-home-farm` was cut from `origin/develop` at `cd23123`. Lanes never push `main` or
`develop`, never rebase or force-push a pushed branch, and sync by merging
`origin/m2-home-farm`. A message from another lane is never founder approval.

## Owned paths

### play

Platform files on the m2 lineage (sole writer): `package.json`, `package-lock.json`,
`eslint.config.mjs`, `postcss.config.mjs`, `playwright.config.ts`, `lighthouserc.json`,
`.claude/launch.json` (frozen after the bootstrap),
`.github/workflows/layer1.yml` (until reconciliation, then backend), `docs/lanes.md`,
`proof/M2/.gitignore`.

Play works through three in-session helpers. Helpers never run git and write only inside
their own globs; the play lead reviews and commits. For as-written copying the lead may add
helpers on the cheaper model (founder 2026-12-13, "Steady: 4 lanes (rec)"). Each one writes only
the files its brief names, inside one helper's globs below, and hands them over when it is done.

| Helper | Globs |
|---|---|
| [ui] | `app/layout.tsx`, `app/globals.css`, `app/legacy.css`, `app/not-found.tsx`, `app/global-error.tsx`, `app/error.tsx` (styling only, after reconciliation), `app/{title,map,island,research,codex,settings}/**`, `app/dev/ui/**`, `app/dev/kit/**`, `app/dev/island/**` (the private island screen with the placeholder scene; founder ruling 2026-12-12), `components/{cockpit,screens,ui,icons}/**`, `components/cinematics/ui/**`, `lib/design/**`, `lib/editor/**`, `lib/ui/**`, `fixtures/ui/**`, `lib/audio/**`, `lib/stores/{session,settings,cockpit}.ts`, `scripts/ui/**`, `public/monaco/**`, `public/favicon.svg`, `e2e/ui/**`, `tests/ui/**`, `tests/frontend-css.test.ts`, `types/ui-*.d.ts`, `proof/M2/play/ui/**` |
| [world] | `components/world/**`, `components/cinematics/world/**`, `lib/sim/**`, `lib/stores/{playback,selection,bossy,quality,sky}.ts`, `app/dev/{bench,asset-viewer,playback,world}/**`, `fixtures/engine/**`, `content/islands/*/world.json`, `scripts/world/**`, `e2e/world/**`, `tests/world/**`, `types/world-*.d.ts`, `proof/M2/play/world/**` |
| [qa] | `e2e/qa/**`, `e2e/.gitignore`, `tests/qa/**`, `scripts/qa/**`, `scripts/budget.mjs`, `fixtures/MOCKS.generated.md`, `proof/M2/baseline/**`, `proof/M2/play/**` except `proof/M2/play/ui/**` and `proof/M2/play/world/**` |
| lead | The platform files above, `app/dev/layout.tsx`, and the final pack `proof/M2/<date>-<sha>/` |

The screens (M2.11) are shared by [ui] and [world]; the lead splits each screen's files
between them before work starts. At cutover only, play deletes the v1 files it inherits:
`app/classic/page.tsx` (at `app/page.tsx` until founder answer line 157), every v1 `components/*.tsx`, `lib/{animate,sampleFrames,motion,music,sfx,farmPalette,explainCode,explainError}.ts`,
`lib/sim/legacy.ts`, `types/three-examples.d.ts`, `public/models/**` and their v1 tests,
`tests/animate.test.ts` and `tests/frontend-display.test.ts`.
Each deletion is confirmed by the founder.

### art

`art/**`, `docs/art/**`, `scripts/assets/**`, `lib/assets/**`, `public/assets/**`,
`public/music/**`, `tests/assets/**`, `proof/M2/art/**`.

### backend

`engine/**`, `spikes/**`, `runner/**`, `content/**` (except `content/islands/*/world.json`),
`lib/{runner,save,game,content,client,runtimes}/**` (`lib/runtimes/**`: the in-browser circuit simulator, later the SQL runtime; coordinator 2026-12-13), `lib/types.ts`, `lib/persist.ts`,
`lib/drills.ts`, `lib/curriculum.ts`, `lib/objectiveCatalog.generated.json`, `app/api/**`,
`app/error.tsx` (logic), `instrumentation-client.ts`, `scripts/engine-*.mjs`,
`scripts/java-env.mjs`, `scripts/{lib,content,runner}/**`, the `tests/*` files that exist
at `cd23123` (except `tests/frontend-css.test.ts`, `tests/animate.test.ts` and
`tests/frontend-display.test.ts`), `tests/{engine,backend}/**`, `docs/**` (except
this file and `docs/art/**`), `proof/{M0,M1}/**`, `proof/M2/backend/**`, `AGENTS.md`,
`CLAUDE.md`, `MEMORY.md`, `OUTLINE.md`, `next.config.ts`, `vercel.ts`, `tsconfig.json`,
`vitest.config.ts`, `vitest.setup.ts`, the root `.gitignore`, and
`.github/workflows/**` after reconciliation.

## Shared files

| File | Rule |
|---|---|
| `package.json`, `package-lock.json` | Play writes them on the m2 lineage; art and backend ask by message. New packages come only from the approved list (AGENTS.md §10), pinned exact. The lockfile is never hand-merged: take the target's copy, run `npm install --package-lock-only --ignore-scripts`, then an incremental `npm install` under the heavy lock, then `npm ls --all`. Never `npm ci` in a lane; CI runs it. |
| `tsconfig.json`, `vitest.config.ts`, `vitest.setup.ts`, `next.config.ts`, `vercel.ts` | Backend only, frozen for M2. Ambient types go in lane-owned `types/<lane>-*.d.ts` files. Change requests go to backend with the exact diff. One exception (coordinator, 2026-12-08): the line `oxc: { jsx: { runtime: "automatic" } },` in `vitest.config.ts`, added in its own commit on `m2-play` and identically on `m1-foundation`; the glob check is waived for that line. |
| v1 files: `app/classic/page.tsx`, the v1 `components/*.tsx`, the v1 `lib/*.ts` in the cutover list, `public/models/**`, `tests/animate.test.ts`, `tests/frontend-display.test.ts` | Read-only. Replaced or deleted after reconciliation, never patched. |
| `eslint.config.mjs` | Play on the m2 lineage, unchanged on `m1-foundation`. Founder ruling 2026-12-07: the file stays as it is, and two checks carry the policy instead. `npm run lint` passes `--ignore-pattern` for the generated folders (`public/monaco/**`, `e2e/test-results/**`, `e2e/report/**`), so lint through the npm script, never a bare `eslint .`. `tests/qa/gsap-boundary.test.ts` fails on any `gsap` or `@gsap/*` import outside `components/cinematics/**`; v1's `components/Celebration.tsx` is exempt until cutover. |
| `AGENTS.md`, `CLAUDE.md`, `MEMORY.md`, `OUTLINE.md` | Backend only; the newest copies are on `m1-foundation`. Lanes read them with `git show origin/m1-foundation:<file>` and send doc changes by message. |
| Root `.gitignore` | Backend only. Lanes use nested files: `art/.gitignore`, `e2e/.gitignore`, `public/monaco/.gitignore`, `proof/M2/.gitignore`. |
| `lib/design/tokens.json` | The one palette source. Its values are founder rulings: any change needs founder approval. Art reads only the `diorama` section. |
| `lib/stores/*.ts` | One file per store, no `index.ts` barrel. Other code calls exported actions and selectors only. |
| `lib/assets/**` | Generated by art from per-asset `contract.json` files. Play reads it and asks art for new names by message. |
| `app/dev/**` | `app/dev/layout.tsx` answers 404 when `VERCEL_ENV` is `production`; previews and local builds keep the pages. |

## Merge protocol

1. Merge `origin/m2-home-farm` into the lane branch first. Never rebase a pushed branch.
2. Open the PR into `m2-home-farm`. The `layer1` workflow (npm ci, lint, typecheck, Vitest,
   next build) must pass.
3. Message the coordinating session with the PR link. It checks ownership and merges with
   "Create a merge commit", never squash or rebase-merge, because lane branches keep going.
4. Exception: the reconciliation PR (`chore/m2-reconcile`) is reviewed by backend and
   merged with a merge commit; the glob check is waived for it.

## Machine rules

The machine is an 8 GB fanless M2 shared by every lane.

- **Heavy-job lock.** One heavy job at a time on the whole machine: `next build` or a cold
  `next dev` compile, `vitest run`, `tsc`, the engine scripts, `blender -b`, Playwright and
  `npm install`. Wrap each one:
  `lockf -k -t 1800 ~/Developer/.farm-bots-heavy.lock <command>`.
- **Memory gate.** Before a heavy job, `sysctl -n kern.memorystatus_vm_pressure_level` must
  read 1. At 2, start only if swap-ins measured with `vm_stat 5` stay under 20 MB/s;
  otherwise wait. Measure the first run of each new kind of job with `/usr/bin/time -l`.
- **Limits.** `VITEST_MAX_WORKERS=2`. At most one `next dev` on the machine, stopped when
  idle; prefer `next build` + `next start` for checks. At most one Playwright browser,
  `workers: 1`, headless, through the installed Chrome; no browser downloads without the
  founder's yes. Timing and performance numbers count only at pressure level 1 in an
  announced quiet window; otherwise they are marked provisional.
- **Load metrics.** Founder ruling 2026-12-07: LCP, INP and CLS come from `web-vitals`
  6.2.3 in the page, and TBT from the summed long-task time, in headless Chrome with a 4×
  CPU slowdown. Founder ruling 2026-12-12 adds Lighthouse CI on top: `npm run perf:budget`
  (`next build`, then `npm run perf:lhci` on that build) with `lighthouserc.json`, Lighthouse's
  desktop preset, median of 3 runs: LCP < 2.5 s, CLS < 0.1, TBT < 200 ms, scripts ≤ 150 KB
  transferred on `/title` (the landing route) and ≤ 300 KB on the app routes. Its reports
  stay local in `proof/M2/play/qa/work/lighthouse/`. Playwright runs at 1024, 1440 and 1920
  px only (no 320 or 768) with axe on the WCAG 2.2 AA rules.
- **Disk.** Keep at least 40 GB free.
- **Ports.** 3000: the main checkout (`farm-bots` in `.claude/launch.json`). 3001: the play
  worktree's dev server (`farm-bots-play`). 3002: Playwright's own `next start`, never
  reused (`reuseExistingServer: false`), so a run never tests a dev server; Lighthouse CI
  starts its own `next start` there too (both run under the heavy-job lock, never together).

## Handoff folder

`~/Developer/farm-bots-handoff/` sits outside every repo. Backend writes it (contract v2
envelopes, golden traces, the types-only stub); play and art read it. A lane that commits a
copy records its provenance: engine hash, source commit and date.

## Mock data

Mock data never poses as real. Every fixture under `fixtures/engine/**` and `fixtures/ui/**` carries
`{ label, removedBy }` metadata, and runs driven by fixtures show a visible FIXTURE RUN
label. `npm run mocks:report` writes the register `fixtures/MOCKS.generated.md`; a test
fails when a fixture lacks metadata or the register is stale. A fixture leaves the register
in the integration PR that replaces it with real data.

## Reserved scripts

Every planned M2 script key exists in `package.json` from the bootstrap on, pointing at a
file in its owner's folder. A reserved script fails with "Cannot find module" until its
owner adds the file.

| Script | Runs | Owner |
|---|---|---|
| `ui:copy-monaco` | `node scripts/ui/copy-monaco.mjs` (also from `predev` and `prebuild`) | play [ui] |
| `ui:tokens` | `node scripts/ui/tokens.mjs` | play [ui] |
| `world:registry` | `node scripts/world/registry.mjs` (regenerates `components/world/islands/registry.generated.json`) | play [world] |
| `e2e` | `playwright test` | play |
| `qa:e2e` | `playwright test e2e/qa` | play [qa] |
| `budget` | `node scripts/budget.mjs` | play [qa] |
| `perf:budget` | `next build`, then `npm run perf:lhci` | play |
| `perf:lhci` | Lighthouse CI on the last build with `lighthouserc.json`; reports stay in `proof/M2/play/qa/work/lighthouse/` | play |
| `mocks:report` | `node scripts/qa/mocks-report.mjs` | play [qa] |
| `art:build` | `blender -b --factory-startup --threads 4 --python-exit-code 1 -P art/blender/build.py -- --asset` | art |
| `assets:optimize` | `node scripts/assets/optimize.mjs` | art |
| `assets:gen` | `node scripts/assets/gen.mjs` | art |
