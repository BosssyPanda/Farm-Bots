# CLAUDE.md: working in this repo

How to work here. **[AGENTS.md](AGENTS.md) is the source of truth** for what we are building and wins any conflict. [OUTLINE.md](OUTLINE.md) is the one-page overview; [MEMORY.md](MEMORY.md) holds the current state.

## What this is

Farm Bots: Archipelago is a browser game (Next.js 15 on Vercel) in which a solo learner writes real Java 17 to automate Bossy, a foreman panda with a drone-pack, across a 3D archipelago that covers the 77 in-scope understandings of the IB DP Computer Science guide (SL + HL: every programming-related one plus the Theme A extras). Player Java runs in Vercel Sandbox, where hidden randomized tests plus structure checks and operation counts decide a pass, and the browser replays the returned frame stream; SQL and logic-gate tasks run in the browser. The repo is mid-overhaul (M0 approved 2026-12-06; M1 in progress on branch `m1-foundation`): AGENTS.md describes the target; the code is still v1. **Build order (user rulings 2026-12-08 and 2026-12-12): breadth-first.** The first full pass comes first: every in-scope IB concept gets a lesson of 4 to 6 short steps plus its gate challenge checked by hidden random tests. Drills, worked solutions, anti-shortcut guards and detailed art come in the deeper pass. **Universe plan v2 (approved 2026-12-13, AGENTS.md §2):** the first pass also carries the island chain (75% of the previous island's gate challenges opens the next) and test-out, XP and levels, the daily goal, the streak and Daily Review, challenge-paid unlocks, coins from farm runs that buy only style, the persistent farm, all 10 crops and 14 machines, personal bests and the step debugger. Go-live is one launch after the first full pass, with all 9 islands and all 77 concepts (AGENTS.md §8).

**Look (user rulings 2026-12-12, AGENTS.md §2):** the remake's look is not good enough yet; the bar is the best professional real-time 3D web work, researched, never guessed. The look is blocky: on 2026-12-13 the user approved the blocky Home Farm look (the island, big-head Bossy, and the "Foreman's kit" screen with a painted wooden plank Run button) to build into the game. The Foreman's kit and the Fredoka lettering are the look of the whole game; warm-dark and Fraunces are retired, and Title, World Map and Settings stay private until each is converted, with a look check by the user. The 9 islands float in the sky above the clouds, with a living world, a cinematic camera, big reactions to the player's code and a changing sky and weather. Every island goes: an exact brief the user approves, the island alone as its own live page, the user's live check, then the game. Until then the island shows as locked, "coming soon", its lessons and challenges included (since the launch waits for all 9 islands, players never meet it; previews do); stand-in scenes stay private to the lanes and are never shown to the user or to players.

## Where things live

| What | Where |
|---|---|
| Working repo | `~/Developer/farm-bots`, branch `develop` |
| Old checkout | The `The Farmer Was Replaced` checkout under the iCloud-synced `~/Desktop`: a frozen backup. Never develop, commit or delete there |
| GitHub | https://github.com/BosssyPanda/Farm-Bots (public) |
| Approved plan | `~/.claude/plans/as-you-may-know-eager-sunset-of-e7fe6818-1289-4005-a3e1-5796e392569c.md` (outside the repo) |
| Proof packs | `proof/<M>/<date>-<sha>/` |
| Content rules | [docs/content/STYLE.md](docs/content/STYLE.md), [docs/agents/](docs/agents/), [content/ib/SOURCES.md](content/ib/SOURCES.md) |

## Repo layout

Today (v1 code):

```
app/          page.tsx (single-page cockpit), layout.tsx, globals.css, error.tsx (error boundary, logic only), api/run, api/objectives; instrumentation-client.ts at the root is BotID's client half (M1 step 8)
components/   cockpit panels, FarmView (2D grid), IslandFarm.tsx (3D island), Editor (Monaco), Celebration (GSAP)
lib/          runner/ (contract, select, engine (what both runners share), local, sandbox, mock, availability (the release lock), slots (8 run slots)), save/ (save schema 3, U1: schema, storage, migration from schema 2, export/import), game/ (progress reducer, concept registry, and the universe reducers: islands, unlocks, steps, XP, level, daily goal, streak, coins, cosmetics, album, notices, reconcile), client/ (RunController, save store, step session (U2: a lesson step's runs, hints and Show me), runNote), content/ (generated catalog, gitignored), drills, curriculum, persist, motion
engine/       flat Java engine (Farm, Drone, Objective, Objectives, Progress, Runner, ...) + solutions/ (33 reference solutions)
engine/src/   the sealed farmbots module (M1, in progress; exports only farmbots.api): api, core (budgets, watchdog, frames, envelope, Shelf/Ledger operation counting, loop evidence), verify (in-process compile, then the Gate: language rules, symbol allowlist, feature gates, structure rules; a fresh class loader per case), harness (hidden cases: CaseRng, checks, verdict), content (the registry; ContentIndex.java and, once steps exist, StepIndex.java are generated), step (the lesson step run, U2: StepDef, StepSpec, CaseSpecs, Fingerprint, Splice), islands/<island>/ (each objective's <Id>Checks.java; the package drops hyphens: islands/homefarm/), cli (run mode; drill mode, which runs a lesson step)
engine/test/  the module's Java test suite (farmbots.test.AllTests) and the Gate corpus (farmbots/corpus/, 95 fixtures), run by engine:test
engine/tools/ the content tool behind content:lint and content:verify (outside the module, never in the jar)
content/islands/  9 island.json files; objectives/<id>/{spec.json, lesson.md, starter/, solution/, variants/, fakes/} (85 first-pass objectives: the 33 ported v1 objectives plus the challenges lane's 52; Archive Tower has none until the file sandbox and SQL exist; deeper-pass items in [docs/content/deeper-pass.md](docs/content/deeper-pass.md)); concepts/<code>/ holds a concept's lesson steps, all six kinds ([docs/content/steps.md](docs/content/steps.md); all 12 Home Farm concepts, 62 steps (26 server-run, 36 browser-checked), landed 2026-12-13); step-keys.lock.json per island holds the Watch/Predict/Fill answer keys that content:verify makes by running the engine (U3/U4 engine half, built 2026-12-13; Home Farm's 36 keys are committed)
scripts/      java-env.mjs (JDK 17 pin), engine-build.mjs + lib/engine-hash.mjs (module jar + engineHash), engine-test.mjs (Java tests; JaCoCo with --coverage), lib/jacoco.mjs (pinned JaCoCo jars), engine-verify.mjs (v1 objectives not yet ported), content/ (spec.json schema in lib.mjs; gen, lint, verify), runner/ (corretto.mjs: the pinned JDK; snapshot.mjs; vercel-build.mjs)
runner/       snapshot.json: golden snapshot G's id and its Corretto pin (written by `npm run runner:snapshot`, M1 step 7)
tests/        Vitest suites (tests/engine/ runs the real jar, including Gate fixtures, content generation, drift and cross-JVM determinism)
public/       models/ (Quaternius GLBs), music/ (21 MP3 tracks)
proof/M0/     baseline logs
```

Target (AGENTS.md §5.1): routes per screen; `components/{cockpit,world,screens,cinematics}`; `content/ib`, `content/islands/<island>`; `engine/src/farmbots/` (JPMS module); `lib/{game,save,runner,runtimes,sim,assets}`; `art/`; `runner/snapshot.json`; `docs/`.

## Commands

| Command | What it does |
|---|---|
| `npm ci` | Install exact dependencies from the lockfile |
| `npm run dev` | Next.js dev server on port 3000 (`.claude/launch.json` config `farm-bots`) |
| `npm run build` / `npm run start` | Production build / serve it (`prebuild` runs `content:gen` first) |
| `npm run lint` | ESLint, zero warnings allowed; skips session worktrees under `.claude/` (Vitest and tsc skip them too) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run test` | Vitest (`vitest run`), two projects: `app` and `engine` (`tests/engine/`, one file at a time). The engine's 6.5 s timing bounds need the machine's load average below its core count |
| `npm run test:coverage` | Vitest with V8 coverage; reports in `coverage/` (gitignored). Engine coverage: `npm run engine:test -- --coverage` |
| `npm run engine:build` | Build the `farmbots` module (`engine/src`) into `build/farmbots/farmbots.jar`; its engineHash goes to `build/farmbots/engine-hash.json` and into the jar |
| `npm run engine:test` | Build the module, compile `engine/test` against it and run `farmbots.test.AllTests`; `-- --coverage` adds JaCoCo (HTML in `coverage/engine/`) and fails below 80% lines in any engine package (the list is derived from `engine/src`); `-- --only <Class>[,<Class>]` runs a subset (not with `--coverage`) |
| `npm run content:gen` | Generate `ContentIndex.java`, `lib/content/catalog.generated.json`, the slim client registry and the challenge list play's screens read (`lib/content/challenges.generated.json`) from `content/islands/`, plus, once steps exist, `StepIndex.java` (server-run steps only) and `lib/content/steps/<island>.generated.json` (every written step, in walk order) (pure Node, no JDK; byte-identical across runs; `engine:build`, `build`, `lint`, `typecheck`, `test` and `test:coverage` run it first, since `lib/game/` imports the generated catalog) |
| `npm run content:lint` | Check every objective's spec and programs (AGENTS.md §5.8) and every lesson step of all six kinds (`scripts/content/steps.mjs`, `browser-steps.mjs`), including the whole-walk rule: every step a `concept.json` lists must exist; `-- --island <id>` or `-- --objective <id>` narrows it (the across-step and answer-key checks run only on the whole repo) |
| `npm run content:verify` | Run every objective's programs on 50 seeds: R1, R4, reference timing, determinism in one JVM and across 2 JVMs (AGENTS.md §5.8), and every server-run lesson step's programs (given, variants, fakes by their `fails`); then runs every Watch, Predict and Fill step's programs once in the engine and writes their answer keys to `content/islands/<island>/step-keys.lock.json` (commit it); same filters as `content:lint` (`--objective` also takes the steps of the concepts that challenge gates) |
| `npm run engine:build:v1` | Compile the v1 flat engine (`engine/*.java`) into `build/engine` (until the 33 objectives are ported) |
| `npm run engine:run` | Run the v1 engine `Runner` (run `engine:build:v1` first) |
| `npm run engine:catalog` | Print the v1 objective catalog (`Runner --catalog`; run `engine:build:v1` first) |
| `npm run engine:verify` | Compile and check every v1 reference solution (`scripts/engine-verify.mjs`); `content:verify` replaces it objective by objective |
| `node scripts/java-env.mjs --print` | Print the pinned JAVA_HOME |
| `node scripts/java-env.mjs <cmd> [args...]` | Run any command with JAVA_HOME and PATH pinned to JDK 17 |
| `npm run runner:snapshot` | Build golden snapshot G in Vercel Sandbox from the pinned Corretto 17.0.21.1.2 (`scripts/runner/corretto.mjs`) and write `runner/snapshot.json`. It refuses to overwrite that file without `-- --replace` and never deletes a snapshot. Needs a fresh `VERCEL_OIDC_TOKEN` (the environment wins over `.env.local`; `vercel env pull <file>` gives a 12-hour token) |
| `npm run test:sandbox` | The live smoke: 10 real runs through SandboxRunner (needs `runner/snapshot.json`, a built jar and `VERCEL_OIDC_TOKEN` in the environment). Fails on a wrong outcome or a p50 over 4.5 s. Announce a quiet window first |
| `vercel curl <path> --deployment <url>` | Request a protected preview; curl options go after `--` (e.g. `-- --request POST`). Its first use may create a protection-bypass secret: check `vercel project protection` and ask the user before relying on it |

- **JDK pin:** every `engine:*` script pins JDK 17 through `scripts/java-env.mjs` (`engine:build` imports it and also checks that `javac` is 17). It uses `$JAVA_HOME` if that is a JDK 17, else `/usr/libexec/java_home -v 17`, else it exits 1 with a named `JavaToolchainError`. `npm run dev` on `m1-foundation` uses the v2 LocalRunner, which takes the same JDK 17 (`$JAVA_HOME` if it is a JDK 17, else `/usr/libexec/java_home -v 17`) and refuses a JRE or any other version.
- **Runner on `m1-foundation`** (M1 step 6, `lib/runner/select.ts`, AGENTS.md §5.2): `FARM_BOTS_RUNNER` is exactly `local`, `sandbox` or `mock`, and every misconfiguration throws, so the run API answers `infra_error`. Unset means `local` only under `NODE_ENV=development`. On Vercel, unset means `sandbox` (M1 step 7: `SandboxRunner`, one fresh microVM per run from golden snapshot G); `local` and `mock` throw there, and `mock` exists only under `NODE_ENV=test`. M1 step 8 hardened the route (AGENTS.md §5.2): BotID runs only in a build made on Vercel, both the route's check and the browser half in `instrumentation-client.ts` (so `next build && next start` for the browser tests runs without it), 8 run slots per instance, and only registered objectives or `free-plot` run. On the production deployment an island whose `island.json` has `live: false` answers `objective_locked`; previews and development run everything. `/api/run` takes only contract v2 bodies, so the v1 page's Run button and write-the-line drills fail until play's cutover replaces the page: the page runs v1 content, which no v2 change can grade. Since 2026-12-13 a v2 drill is a lesson step's run (U2): it names a step id such as `B2.3.1/tweak` with `save: null`, and only a registered server-run step runs. M1 step 10 built the RunController and the client save store (`lib/client/`) for play's screens instead. `develop` still has the v1 runner (`DemoRunner` on Vercel, bug F1); live production is older code (a 2026-06-22 CLI deploy of 235e2e6, no env vars set) whose default is `SandboxRunner`.
- **Planned scripts** (not in package.json yet): `verify:all`, `coverage:ib --island <id>`, `economy:sim`, `art:build -- <asset>`, and play's `perf:budget` (Lighthouse CI, desktop preset).
- **Toolchain (M0):** Amazon Corretto 17.0.21.1, user install at `~/Library/Java/JavaVirtualMachines/amazon-corretto-17.jdk`; Vercel CLI 68.6.0; Blender 5.1.2 at `/Applications/Blender.app` with the MCP for Blender add-on (protocol 18). The MCP for Blender server starts only in this project, from `.mcp.json` (mcp-for-blender 2.5.2, telemetry off; user ruling 2026-12-12).

## Golden rules

1. **AGENTS.md is the source of truth.** When the spec changes (curriculum, API, contract, rules), update CLAUDE.md, OUTLINE.md and MEMORY.md in the same change.
2. **Untrusted code runs only in Vercel Sandbox.** Never execute player code on the Vercel function host. LocalRunner is for development on this machine only.
3. **No silent fallbacks.** DemoRunner and every silent fallback are removed in M1: runner misconfiguration throws and failures surface as typed statuses. Never add a fallback that hides a failure.
4. **Objectives must be passable only with the concept.** Rules R1-R5 (AGENTS.md §5.3): the starter fails, ≥ 10 hidden cases decide, and structure facts or operation counts prove the concept. Grade engine-owned state, return values and operation counters; `watch()` is display-only. In the first full pass, hidden random tests decide: the reference passes 50 seeds and the starter fails. Fakes, structure rules and the cheater gate come in the deeper pass (`CONTENT_PASS` in `scripts/content/lib.mjs`; user ruling 2026-12-08).
5. **Generated registries, no hand-kept shared lists.** Catalog, registries, codec order, island gates and the unlock registry are generated. Island sessions touch only `content/islands/<id>/`, `engine/src/farmbots/islands/<id>/` and `art/islands/<id>/`. Each shared platform file has exactly one owner lane ("Lanes" below), never two writers.
6. **Content follows [docs/content/STYLE.md](docs/content/STYLE.md):** IB-style Java 17 (no `var`, records, lambdas, streams), features unlocked by concept, drill answer keys from execution, never hand-traced.
7. **Blender: scripts are the source of truth.** Build headless from `art/blender/`. The MCP bridge is for inspection only (the user starts it); copy any tuning found there back into the scripts. Its generation tools (which can cost credits) are not planned: ask first.
8. **Forensic bug protocol:** reproduce, failing test, one root cause, minimal fix, re-run plus a regression check.
9. **Decisions go to the user.** Anything with more than one defensible outcome goes to the user with a recommendation (AskUserQuestion). Agent output never counts as user approval.
10. **Dependencies:** new dependencies come only from the approved list (AGENTS.md §10), pinned to exact versions; anything else needs the user's approval. Existing v1 dependencies keep their caret ranges until their milestone replaces or pins them. After a change, check the lockfile and re-run lint, typecheck, test and build.
11. **Secrets:** never commit or print `.env*` (`.env.local` holds a `VERCEL_OIDC_TOKEN`), `.vercel/`, tokens or session files.

## Branch and deploy

- `develop` is the integration branch. Work on a milestone branch (`m1-foundation`, `m2-home-farm`, …) and merge it into `develop` one PR at a time, with a merge commit: update from `develop` by merge, regenerate, layer-1 suite. **Never rebase or force-push a pushed branch** (user ruling 2026-12-07). Lane PRs merge into `m2-home-farm` with merge commits through the coordinating session; `m1-foundation` reaches `develop` at M1 step 12. The reconciliation, where backend's work joins play's screens, lands when play's screens are ready to take `/` (user ruling 2026-12-12); no reconciliation PR before that.
- **NEVER push `main`.** `main` (235e2e6) is what production serves. The only exception: after the user's explicit production go-ahead, fast-forward `main` to the approved tag. The planned ask (universe plan v2, approved 2026-12-13): one switch, after the first full pass, with all 9 islands and all 77 concepts; the live link keeps the old game until then.
- Tags: `market-mayhem-final` → 8a39775 (old trading game); `phase0-baseline` → 6dc1e65 (pre-overhaul baseline); `mN-done` when an island milestone is approved.
- Push over HTTPS with the `gh` credential helper (account BosssyPanda). Non-interactive SSH is denied, although a key is registered.
- Commits: `<type>: <description>`, types `feat`, `fix`, `refactor`, `docs`, `test`, `chore`, `perf`, `ci`. No Co-Authored-By lines.
- Vercel: project `farm-bots` (`prj_VWWClxuFFxNJYLR9d7ehUnfDyKFZ`), team `dtang1934-9203s-projects` (`team_fhWrbtDRYDfy6ezJHaUPki1f`), Hobby plan, Node 24.x, production branch `main`. This folder is linked (`.vercel/`, gitignored). Config is `vercel.ts` (`framework: "nextjs"`; `buildCommand` runs `scripts/runner/vercel-build.mjs`, which builds the engine jar with the pinned Corretto 17 before `next build`, M1 step 7), which replaced `vercel.json`.
- Every push builds a Vercel preview. Deployment Protection is on (Vercel Authentication, Standard Protection, `all_except_custom_domains`): previews and generated deployment URLs need a Vercel login, so use `vercel curl`. The production domain `marketmayhem-indol.vercel.app` stays public.
- Never change Deployment Protection, firewall rules, aliases or production settings (including environment variables) without the user's go-ahead. The one pre-approved change is the WAF rate-limit rule, applied via CLI after showing the user the exact rule.

## Lanes and the shared machine (user ruling 2026-12-07)

M2 work runs in parallel with the rest of M1, in 3 lanes plus in-session helpers. Each path has exactly one owner. The full lists arrive in `docs/lanes.md` (play lane, with `m2-home-farm`). In short:

| Lane | Branch | Owns |
|---|---|---|
| backend | `m1-foundation`, then `m2-backend` (cut from `m2-home-farm` after the reconciliation merge) | `engine/**`, `spikes/**`, `runner/**`; `content/**` except `content/islands/*/world.json`; `lib/{runner,save,game,content,client}/**`, `lib/types.ts`; `app/api/**`, `app/error.tsx` (logic), `instrumentation-client.ts`; `scripts/engine-*.mjs`, `scripts/java-env.mjs`, `scripts/{lib,content,runner}/**`; `tests/engine/**`, `tests/backend/**` and today's `tests/*` files except `tests/frontend-css.test.ts`; `docs/**` except `docs/lanes.md` and `docs/art/**`; `proof/M0/**`, `proof/M1/**`; AGENTS, CLAUDE, MEMORY and OUTLINE.md; `next.config.ts`, `vercel.ts`, `tsconfig.json`, the Vitest config, the root `.gitignore`; package.json scripts (its only new dependencies: `botid` and the exact `@vercel/sandbox` pin) |
| art | `claude/m2-art-efa1a3` | `art/**`, `docs/art/**`: Bossy and the world asset kit. Blender runs only here |
| play | `m2-home-farm` lanes | `components/{cockpit,screens,ui,icons,world,cinematics}/**`, the app routes, layout and CSS, `lib/{sim,stores,design,editor,ui,audio,assets}/**`, `content/islands/*/world.json`, `e2e/**`, `playwright.config.ts`, `docs/lanes.md`; `tests/frontend-css.test.ts`, which tests play's CSS (coordinator ruling 2026-12-13) |

Shared config files have one writer per branch lineage:
- **On `m1-foundation`:** backend owns `package.json` and `package-lock.json`, and `eslint.config.mjs` stays unchanged.
- **On the m2 lineage** (`m2-home-farm` and its lanes), play is the sole writer, until the reconciliation merge, of `package.json`, `package-lock.json`, `eslint.config.mjs`, `postcss.config.mjs`, `playwright.config.ts`, `.claude/launch.json` and `.github/workflows/layer1.yml`. Backend takes `layer1.yml` over after reconciliation.

The coordinating session merges lane PRs into `m2-home-farm` after CI and an ownership check. **Pace (user ruling 2026-12-12):** each PR gets one quick, blocker-only reviewer, run as a single agent; never a multi-agent review workflow. **Since 2026-12-13 ("Critical path only (rec)"):** the engine and play lanes keep going with at most 2 helpers each (routine work on the cheaper model), aimed only at Home Farm playable in the real game; the challenges lane parks after checking its drafts; no new island art after Harbor Warehouse; no large fan-outs, and no full-suite runs beyond what a merge needs. **Later on 2026-12-13 ("Play lane first (rec)"):** the engine lane finishes what is in flight (the 85 challenges, Home Farm's goal lines), then only supports the play lane (the reconcile, questions about the RunController, the save store and `runNote()`, and engine or API defects that block a real run on Home Farm); lesson steps (U2 stage 2 onward, U3, U4, U8) wait for the weekly allowance reset on 2026-12-18, and the challenges lane stays parked until then.

**Machine rules (one 8 GB fanless Mac):**
- **One heavy job at a time, machine-wide.** Heavy means engine build, test and verify; `content:lint` and `content:verify` (both build the engine and start a JVM); vitest; tsc; `next build`; Playwright; `blender -b`. Run each as `lockf -k -t 1800 ~/Developer/.farm-bots-heavy.lock <command>`.
- **Memory gate before a heavy job:** `sysctl -n kern.memorystatus_vm_pressure_level` must read 1. Level 2 is allowed only while `vm_stat` shows swap-ins under 20 MB/s; otherwise wait.
- **Vitest:** `VITEST_MAX_WORKERS=2`. While iterating, run only the touched test files; run the full suite before a commit, under the lock.
- **Servers and browsers:** at most one `next dev` on the machine, stopped when not checking pixels. At most one Playwright Chromium (headless, 1 worker).
- **Memory caps:** engine JVMs keep `-Xmx384m`; javac in `engine:build` is capped at `-J-Xmx512m`.
- **Quiet windows:** before engine timing tests or a live sandbox smoke, tell the coordinator and the other lanes 10 minutes ahead; they pause Blender, Playwright, `next` and vitest.
- **Lane worktrees:** they live under `.claude/worktrees/`. Never run `npm ci` in a lane; clone `node_modules` with `cp -cR`, then install only the new packages.
- **Disk:** free space stays at or above 40 GB.

## Approvals and tripwires

Full table: AGENTS.md §10. In short:
- **Hard stop, ask first:** money, paid tiers, new services or accounts; production deploys, alias changes, enabling Sandbox in production; anything destructive (each deletion asked individually); asset downloads (per batch, with filename, source and size); dependencies outside the approved list.
- **Approved:** GitHub push + private preview per milestone (never `main`); the plan's dependency list; re-encoding the 21 music tracks; the WAF rule, applied via CLI after showing the user the exact rule.
- **User gates:** every milestone end (preview + proof pack); Bossy (passed 2026-12-13: the user approved the code-built big-head Bossy, so the Blender model's V2/V3 gates no longer apply); each island's brief and its live standalone page; balance checkpoints C1-C4.

## Motion

- Motion (`motion/react`) for UI animation; shared tokens live in `lib/motion.ts`.
- GSAP only in `components/cinematics/` (the guard test `tests/qa/gsap-boundary.test.ts` enforces it from M2, user ruling 2026-12-07; today GSAP is used only in `components/Celebration.tsx`). Never animate the same element or property with both.
- 3D motion uses frame-rate-independent damping. The RenderGovernor (M2; today's render loop never pauses) runs 60 fps for purposeful motion, 30 when ambient, and 0 when hidden, off-screen, context-lost, or under reduced motion with nothing changing (AGENTS.md §6.3).
- Every animation has a documented reduced-motion version. `useMotionPolicy()` (M2) combines the OS setting with the in-game override (System / Reduce / Full).
- Load the motion-design skill (`.claude/skills/motion-design`) before building a major animated feature.

## Plugin status

### DO NOT USE: Higgsfield skills (pending security review)

The four Higgsfield skills (`higgsfield-generate`, `higgsfield-marketplace-cards`, `higgsfield-product-photoshoot`, `higgsfield-soul-id`) were flagged **Critical Risk by Snyk** and **High Risk by Gen scanner** during installation. They are **quarantined** and must not be invoked by any agent or workflow until the owner reviews and clears them.

- Symlinks removed from `.claude/skills/`
- Source preserved (not deleted) in `.agents/skills-quarantined/`
- Reinstate only after explicit owner sign-off

The quarantine covers this repo's copies only. On 2026-12-06 a `higgsfield-generate` skill and Higgsfield generation tools (MCP) were still visible at user level in Claude sessions: do not invoke them either. Generation also costs credits (a money tripwire).

### Pending auth: unusable until credentials exist

Checked 2026-12-06: `FIRECRAWL_API_KEY` and `MORPH_API_KEY` are unset in the shell, no Morph MCP server is configured, and no BuildPartner CLI is installed.

| Tool | What's needed |
|---|---|
| Firecrawl | `FIRECRAWL_API_KEY` env var, then `/firecrawl:setup` |
| Morph MCP | `MORPH_API_KEY` from morph.so, then `claude mcp add filesystem-with-morph` |
| BuildPartner.ai | Account/token at buildpartner.ai, then re-run install |

Getting any of these means a new account or service: ask the user first.

## Definition of done (per milestone)

A milestone is done when its "done when" criteria in AGENTS.md §8 pass and its proof pack exists: `proof/<M>/<date>-<sha>/README.md`, a table of layer / command / result / evidence (screenshots at key states, real test output, live URL plus step walkthrough, metrics). Heavy artefacts are zipped onto that milestone's GitHub Release. Every milestone runs check layers 1-2; M9 and M16 run all four (AGENTS.md §9). No "works" claim without the proof pack.

**Browser proof (user ruling 2026-12-12):** Playwright at 1024, 1440 and 1920 px, axe at WCAG 2.2 AA, and Lighthouse CI budgets (desktop preset) on top of web-vitals 6.2.3 and long-task TBT. No 320 or 768 px: for this project that overrides the widths in the user's global rules.
