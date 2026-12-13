# MEMORY.md: current state

Short and current. Spec: [AGENTS.md](AGENTS.md). How to work: [CLAUDE.md](CLAUDE.md). Update this file whenever a milestone step lands.

## Now (2026-12-12)

- **Rulings of 2026-12-12** (given in the coordinating session at 11:49Z and 12:00Z, confirmed by the user in the backend session; AGENTS.md §2): browser proof at 1024, 1440 and 1920 px with Playwright, axe WCAG 2.2 AA and Lighthouse CI on top of web-vitals (no 320 or 768 px); 3 lanes with lighter checks (one quick reviewer per PR, no multi-agent review workflows); the Dec 11 `.mcp.json` (MCP for Blender only in this project) and Lighthouse config are folded in; the Dec 11 v1-fix card is dropped.
- **Look rulings of 2026-12-12** (given in the coordinating session at 13:01-13:59Z, confirmed by the user in the backend session; AGENTS.md §2): the remake's look is not good enough, and the bar is the best professional real-time 3D web work; blocky or realistic stays open until the user picks from two live Home Farm samples, and look work waits for the pick; the 9 islands float in the sky above the clouds; motion means a living world, a cinematic camera, big reactions to the player's code and a changing sky and weather; every island goes brief, then its own live page, then the user's live check, then the game (replacing island concept renders); everything first, then the spectacle, stays.
- **M1 step 5b is done:** all 33 v1 objectives run on hidden tests (19 Home Farm, 11 Market Town, 3 Hedge Maze). Every reference passes 50 seeds, every starter fails, and content:lint and content:verify are green with byte-identical verdicts across 2 JVMs. Ports grade engine state, return values and Shelf/Ledger counts, never `watch()`. Method challenges use `"wrapper": "none"`; the 3 early number challenges are fill-in methods (user ruling 2026-12-12). Dropped v1 parts and deferred guards: [docs/content/deeper-pass.md](docs/content/deeper-pass.md).
- **M1 step 6 is done:** contract v2 (`lib/runner/contract.ts`), runner selection with no silent default (`lib/runner/select.ts`), the v2 LocalRunner and a test-only MockRunner. Objective runs (AGENTS.md §5.5) run a typical visible case from a seed fixed per objective, plus the hidden verdict, in one JVM; every run part starts with `run.start`, and Shelf/Ledger operations are replay frames. Fixed bugs C1, C2, C3, C8, C13, C14, S2 and S3; C15 stays red until steps 9 and 10. All 33 references pass and all 33 starters fail through the run path. The v1 page's Run button and write-the-line drills fail with a typed 400 until play's cutover replaces the page (it runs v1 content, which no v2 change can grade); on Vercel every run answers 503 until step 7. `DemoRunner` and `lib/sampleFrames.ts` are deleted (user go-ahead 2026-12-12); the other v1 runner files go with step 7.
- **Handoff 3 is out** (`farm-bots-handoff/run-v2/`): the real contract types and six real envelopes for play.
- **M1 step 9 is done:** SaveV2 (`lib/save/`: strict schema, storage with the old-save notice and backups, export/import with SHA-256) and the progress reducer (`lib/game/progress.ts`: credit only for new code, mastery from the generated registry, recaps, the worked-solution unlock). Progress first (user ruling 2026-12-12, AGENTS.md §2 "Save scope"): crops, research and the persistent home farm keep empty save slots until the deeper pass. Crash and endless-loop runs count as failed attempts but move only the help counters (user ruling 2026-12-12, "Crash runs"). Nothing is wired to the UI until step 10.
- **M1 step 10 is done:** the RunController (`lib/client/runController.ts`: one run at a time, an injected transport, the save committed through `applyRun` when the reply arrives), the client save store (`lib/client/saveStore.ts`: stable snapshot with the old-save notice and the corrupt, conflict and unsaved-write states; another tab's newer save adopted before each write; unreadable stored text never overwritten), `parseRunReply` with the client codes `infra-network` and `infra-reply`, and `run.call` (AGENTS.md §5.5). C15's test is green; C3, C5 and C6 hold as controller tests. Playback limits are the play lane's, and the v1 page and its drills are not rewired (they leave at play's cutover). Handoff 4 (`farm-bots-handoff/step10/`) gives play byte copies of the contract, save, game and client modules plus envelopes with `run.call`.
- **M1 step 7 is done (local proof; the preview check is pending):** SandboxRunner (`lib/runner/sandbox.ts`) runs each request in a fresh microVM from golden snapshot G behind an injected SDK facade, starts the command detached and kills it itself (bug S4), and creates with `persistent: false` (bug S9). The route hands it the stop through `defer` (`after()`). `lib/runner/engine.ts` holds what both runners share; the v1 runner files are deleted (user's yes). `npm run runner:snapshot` built G (`snap_WTPLfnjIn4coCIMDFahuZN58nVOm`, 0.308 GB, recorded in `runner/snapshot.json`). Vercel builds the jar with the pinned Corretto through `scripts/runner/vercel-build.mjs`. Live smoke (`npm run test:sandbox`, 10 runs from the laptop): p50 4.45 s, p95 5.78 s, Active CPU mean 2.50 s; numbers and cost in AGENTS.md §5.2 "Measured".
- **M1 step 8 is done (local proof; the preview checks are pending; the WAF rule is live since 2026-12-13, after the user approved the exact rule):** the route checks BotID (on Vercel only), then the body, the objective, a run slot and the runner, with the HTTP mapping of AGENTS.md §5.2. `botid` 1.5.15 (`instrumentation-client.ts`); 8 run slots (`lib/runner/slots.ts`); the release lock (`live` in each `island.json`, all false today; the production deployment answers `objective_locked`); shared shapes for objective_locked, runner_busy and quota_exhausted (`runApiResponse`); a sandbox 429 answers runner_busy and is logged with its Retry-After; quota_exhausted is not produced yet (the spent-quota error is unidentified); `app/error.tsx`. Fixes bugs S6 and C9 (C9 already held by the engine caps and the envelope cap).
- **Next (backend):** the preview checks of steps 7 and 8 (a real run, and BotID passing a fetch from a page) once the user signs in to Vercel in the browser pane; then U1. UNIVERSE-BRIEF-v2 was approved by the user on 2026-12-13 (backend parts: §7.2, §9.1, §12 items U1 to U12); it lives in the coordinator's handoff folder, outside the repo.
- **Reconciliation** (`m1-foundation` into play's screens): user ruling 2026-12-12 (AGENTS.md §2 "Joining the lanes"): it lands with play's cutover, when play's screens take `/` and use step 10's RunController. No reconciliation PR before that; the v1 page and its drills go then, each deletion with the user's own yes.
- The overhaul plan was approved on 2026-12-06; the user's rulings are AGENTS.md §2. Plan file (outside the repo): `~/.claude/plans/as-you-may-know-eager-sunset-of-e7fe6818-1289-4005-a3e1-5796e392569c.md`.
- Milestone: **M1 (foundation), in progress** on branch `m1-foundation` (from `develop`). **M0 was approved by the user on 2026-12-06** with one item open: the user starts the Blender MCP server (nothing needs it before M2). M1 step 0: spikes S1 and S2 are measured; S3 failed on speed (exact traces, but 20,000 steps take 10-13 s at p95 against 3 s), so step 11 moves to M2 step 5. The user ruled the fallback: a fast "approximate" statement tracer, with the S3 JDI recorder as its test oracle, after a short instrumentation spike ([docs/spikes.md](docs/spikes.md) and `spikes/`, on `m1-foundation`). M1 step 1 is done: `npm run engine:build` builds the sealed `farmbots` module (`engine/src/`) into `build/farmbots/farmbots.jar` with its engineHash (`tests/engine/toolchain.test.mjs`); the v1 engine now builds with `npm run engine:build:v1`. M1 step 2 is done: the module runs player Java with tick and step budgets, a watchdog that ends tick-free loops as `time_limit` (deadline counted from JVM start), capped frames and output, and exactly one envelope on stdout (`npm run engine:test`: Java suite with JaCoCo; `tests/engine/engine-run.test.mjs`: the real jar under the production JVM flags). M1 step 3 is done:
  - **The Gate:** language rules, symbol allowlist, feature gates and structure rules check player code after javac's analysis, before any bytecode exists. Evidence: a corpus of 90 fixtures (`engine/test/farmbots/corpus/`, `tests/engine/gate-corpus.test.mjs`).
  - **Run integrity:** hardened against StackOverflowError tears. The budget's sticky state decides the status, engine entry points record torn calls, and every engine path is rehearsed before player code. Evidence: `tests/engine/engine-integrity.test.mjs`.
  - **Limit until step 5:** run mode keeps ArrayList, HashMap and HashSet locked until the generated registry exists, so v1 reference solutions that use them fail the Gate.

  M1 step 4 is done:
  - **The hidden-test harness** (`engine/src/farmbots/harness/`) runs 10-40 seeded cases per objective. Each case gets a fresh class loader, a 200k-step cap and a 250 ms safety net.
  - **Grading:** checks start failed and pass only explicitly. Grading reads engine state, return values and Shelf/Ledger operation counts, never `watch()`. The first failing case is reported in plain words.
  - **Determinism:** the same seed gives byte-identical verdict bytes, in one JVM and across JVMs.
  - **Drill mode:** `Main drill` exists with an empty objective registry until step 5. Projected sandbox CPU for a 40-case drill is 2.33-2.56 CPU-s, under the 3 CPU-s flag.
  M1 step 5a is done (commit b102371):
  - **The content platform:** `content/islands/<island>/objectives/<id>/` folders; `content:gen`, `content:lint` and `content:verify`; drill and run modes read the generated registry. Unlocked features are derived from earlier objectives' `unlocks`.
  - **Ported:** 3 objectives (Home Farm: first-sprout, harvest-til-done, sweep-the-field). Verdicts now carry `cases {passed, total}`.
  - **Fix round:** an independent review found 4 loop-evidence cheats. Fix round 1 closed the cheap ones: `replant`, and the sampling gap (checks declare `sampledApis()`, and every call of those methods is sampled).
  - **Deferred to the deeper pass:** the loop-pass hooks (source instrumentation) that close the rest.
- **Breadth-first (user ruling 2026-12-08):**
  - **First pass:** every in-scope IB concept with a short lesson and one challenge checked by hidden random tests. The "all 9 islands as simple playable scenes" part is superseded (user ruling 2026-12-12): an island is shown only with its real look, and until then it is locked "coming soon", lessons included.
  - **Deeper pass:** drills, worked solutions, anti-shortcut guards (fakes, structure rules, the cheater gate) and detailed art. `content:lint` switches by `CONTENT_PASS`. The 50-seed reference check stays now.
  - **Go-live:** superseded on 2026-12-12 by Home Farm first, then grow: the first switch once Home Farm has its real look and its lessons work on a checked preview, then each island as its look is finished; M1 step 12's production ask moves to that first switch.
  - **Backend order:** step 5 (33 ports), then 6, 9, 10, 7 and 8, then lessons and challenges island by island, SL first, plus the SQL and logic-gate checkers.
  - **Island access in the first pass:** every island is open from the start, and the map suggests the next one in §3's order. Superseded in part on 2026-12-12: an island without its real look is locked "coming soon".
  - **Same day:** the recursion trio goes to Hedge Maze. Recorded the play rulings of 2026-12-07: three stays 0.187.0; a GSAP guard test replaces the ESLint rule; web-vitals 6.2.3 plus long-task TBT replace Lighthouse; eslint-config-next stays 16.2.9.
- User rulings of 2026-12-06 after the plan: the golden snapshot uses a jlink + CDS runtime (AGENTS.md §2, §5.2); five more syntax forms are banned in player Java (STYLE.md §1); production stays unchanged until the M1 step 12 go-ahead. Later the same day: nested, local and anonymous classes are banned in player Java (STYLE.md §1); `watch()` is capped at 32 names per run and 120 characters per value; the coverage tools `@vitest/coverage-v8` 4.1.9 and JaCoCo 0.8.16 are approved (AGENTS.md §2, §10). On 2026-12-07: `watch()` names are cut to 40 characters; the game is a website for laptops and desktops only (windows ≥ 1024 px; no phone layout or phone testing; AGENTS.md §2); in strategy-body mode the hidden line 1 auto-imports every `java.util` type the game teaches, locked or not (AGENTS.md §2, STYLE.md §1); the 25-line limit covers only drills and lesson examples; and the drafted content-style rules are approved as written (STYLE.md §11 Q2 and Q7).
- **Lanes (user ruling 2026-12-07):** M2 runs in parallel with the rest of M1, in 3 lanes:
  - backend: this M1 executor, on `m1-foundation`, then `m2-backend`;
  - art: `claude/m2-art-efa1a3`;
  - play: the `m2-home-farm` lanes.

  A coordinating session merges lane PRs into `m2-home-farm`. Pushed branches are merged, never rebased. One heavy job runs at a time on the machine, under `~/Developer/.farm-bots-heavy.lock`, after a memory gate (CLAUDE.md, "Lanes").

  Other rulings that day (AGENTS.md §2): one server reply per run, with a Bossy prep animation and a timer; each crop is its own currency; the camera's default tilt is 50°; Bossy's body is "stylized real"; clicks feel tactile. Backend hands the other lanes contract samples and types in `~/Developer/farm-bots-handoff/` (outside the repo).
- The code is still v1. Production is a Vercel CLI deploy of 2026-06-22 built from `main`'s commit 235e2e6 (2026-06-21) plus uncommitted changes; its runner, `/api/run` and drills files match 235e2e6 byte for byte. No environment variables are set, so its runner defaults to `SandboxRunner` (`DemoRunner` first appears in 6dc1e65). That runner creates every sandbox with SDK defaults (persistent, so each stop saves a 0.64 GB snapshot kept 30 days; open network; 2 vCPUs) and installs a JDK on every call, and `/api/objectives` does this on every page load. Six such sandboxes exist (4 on 2026-11-03, 2 on 2026-12-06), 20-37 CPU-s each; whether their Java runs succeeded is unverified. M1 steps 7 and 10 fix all of it; production changes only at the M1 step 12 go-ahead. Production predates the 33-objective curriculum commit (40c5908, 2026-06-23).

## M0 status (approved by the user on 2026-12-06)

| Step | Status | Evidence |
|---|---|---|
| 1-3 Commit staged work, clone out of iCloud, tags + `develop`, new session | Done | Baseline commit 6dc1e65 (`chore:` type, not the plan's `wip:`); tags `market-mayhem-final` and `phase0-baseline` on origin |
| 4 Java 17 | Done | Corretto 17.0.21.1 at `~/Library/Java/JavaVirtualMachines/amazon-corretto-17.jdk`; `scripts/java-env.mjs` + `tests/java-env.test.mjs` |
| 5 Disk scan, per-item deletions | Done | [Proof README](proof/M0/2026-12-06-6dc1e65/README.md), Approvals + Disk. Deleted with per-item approval: the backup's `node_modules` (643 MB) and `.next` (268 MB), `~/.npm/_cacache` (1.1 GB), the backup `.git`'s " 2" duplicates. Chrome cache kept. 45.9 GB free at the M0 report; floor 40-50 GB |
| 6 Baseline | Done | [proof/M0/2026-12-06-6dc1e65/](proof/M0/2026-12-06-6dc1e65/): `npm ci`, lint, typecheck, 64/64 tests, `engine:build` green. `engine:verify` failed on JDK 17 because a reference solution called a helper named `yield` (a restricted identifier since Java 14); after renaming it `cropYield`, 46/46 checks pass |
| 7 Blender | Add-on updated (protocol 18); bridge pending | Blender 5.1.2. The live bridge runs only after the user clicks "Start MCP Server". At the M0 report `get_addon_status` could not connect; the user approved M0 with this open (needed from M2) |
| 8 Hygiene | Done | `.gitignore` covers `.serena/` and `.env*`. Removed: `public/island*.html`, the 2D animation handoff folder + zip, `components/PixelFarm.tsx`, two reference MP4s, `@rive-app/react-canvas`. Lint, typecheck, 64/64 tests and `next build` green afterwards (proof logs 10-13) |
| 9 Vercel | Done | CLI 68.6.0; folder linked; Deployment Protection was off and was turned on with the user's approval (Vercel Authentication, Standard Protection); `vercel.ts` replaced `vercel.json` |
| 10 Docs | Done | AGENTS.md, CLAUDE.md, OUTLINE.md, MEMORY.md rewritten; `docs/agents/`, `docs/content/STYLE.md`, `content/ib/SOURCES.md` added; reviewed against the plan before commit |
| 11 Project memories | Done | 3 Claude memories (outside the repo): repo location, branch model, plan pointer |

## M0 facts that supersede the plan

- `main` = 235e2e6 is the Farm Bots app production serves. The plan's "`main` = old trading game" was true only for a stale local `main`. **Never push `main`** except to fast-forward it to an approved tag on the user's production go-ahead.
- GitHub origin `https://github.com/BosssyPanda/Farm-Bots` (public); push over HTTPS via the `gh` credential helper (account BosssyPanda). An SSH key is registered (`~/.ssh/id_ed25519`, "Plutus"), but non-interactive SSH is denied (`ssh -o BatchMode=yes -T git@github.com`: permission denied).
- Vercel `farm-bots`: Hobby, Node 24.x, production branch `main`, domain `marketmayhem-indol.vercel.app` (public). Deployment Protection on: Vercel Authentication, Standard Protection; previews need a Vercel login (`vercel curl <path> --deployment <url>`). `.env.local` holds a `VERCEL_OIDC_TOKEN` (gitignored).
- The old iCloud checkout is a frozen backup: never develop there.
- Higgsfield skills stay quarantined (CLAUDE.md).

## Still v1 in the code

- On `develop`, `DemoRunner` is the Vercel default (bug F1: no player code runs) until M1 deletes it; live production still runs the older 235e2e6 runner.
- Every v1 objective is passable without its concept (checks read `watch()`; engine mutators are public); fixed in M1.
- `public/models/`: `wheat.glb` is used by `components/IslandFarm.tsx`; `tree`, `carrot`, `pumpkin` and `drone` GLBs are unused and are removed in M2.
- `engine/solutions/` holds 33 reference solutions; `engine:verify` checks them plus engine behaviour (46 checks).

## Open questions (plan gaps)

Each goes to the user with its recommendation before the step it blocks. Content-rule questions live in [STYLE.md](docs/content/STYLE.md) §11.

None open. All four plan gaps were ruled on 2026-12-06 as recommended (AGENTS.md §2): 40 KB in total across a request's files; a single-objective concept masters through 3 different randomized variants; 3 failed runs in a row set `recapDue`; reference solutions pass 50 seeds.

Also resolved on 2026-12-06: the golden snapshot (switch to jlink + CDS), the production interim (leave production unchanged until the M1 step 12 go-ahead), and the bug IDs (defined in [docs/bugs.md](docs/bugs.md), pinned to `phase0-baseline`; C15, a run timeout that wipes the save, is new and critical).

## Where things live

| What | Where |
|---|---|
| Spec / how-to / overview | [AGENTS.md](AGENTS.md) / [CLAUDE.md](CLAUDE.md) / [OUTLINE.md](OUTLINE.md) |
| Content style, agent roles, syllabus sources | [docs/content/STYLE.md](docs/content/STYLE.md), [docs/agents/](docs/agents/), [content/ib/SOURCES.md](content/ib/SOURCES.md) |
| Proof packs | `proof/<M>/<date>-<sha>/` |
| JDK pin | `scripts/java-env.mjs` |
| Vercel config / link | `vercel.ts` / `.vercel/` (gitignored) |
| Quarantined skills | `.agents/skills-quarantined/` |

## History

- **2026-06-15:** Market Mayhem (Java terminal trading game) final commit; tag `market-mayhem-final` (8a39775).
- **2026-06-16 to 2026-06-23:** v1 Farm Bots: Next.js cockpit, flat Java engine, local/Sandbox runner seam (deployed to production by CLI on 2026-06-22, before the curriculum commit), 33 objectives, 113 drills, 21-track soundtrack.
- **2026-12-06:** overhaul plan approved. M0: repo moved to `~/Developer/farm-bots`, JDK 17 pinned, baseline recorded, `yield` helper fixed, superseded files removed, Vercel linked with protection on, docs rewritten for "Farm Bots: Archipelago". M0 approved by the user (Blender bridge pending). M1 started on `m1-foundation`: spikes S1 (sandbox cost) and S2 (compile gate) measured; the golden snapshot switched to a jlink + CDS runtime by user ruling.
- **2026-12-07:** M1 steps 1-4 landed on `m1-foundation`: the sealed `farmbots` module, run mode with budgets and watchdog, the player-code Gate with run-integrity hardening, and the hidden-test harness with drill mode. Its two reviews found no escape; the one High (a StackOverflowError tear) was fixed in the engine, and `finally` stays allowed. User rulings: website for laptops and desktops only, 40-character `watch()` names, auto-imported `java.util` types.
