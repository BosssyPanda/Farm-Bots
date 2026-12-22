# AGENTS.md: Farm Bots: Archipelago (locked spec)

What we are building. Locked on 2026-12-06, when the user approved the overhaul plan. Every row of §2 is a final user ruling: change one only with the user's explicit approval, and update [CLAUDE.md](CLAUDE.md), [OUTLINE.md](OUTLINE.md) and [MEMORY.md](MEMORY.md) in the same change. When docs disagree, this file wins.

| File | Holds |
|---|---|
| AGENTS.md | The spec (this file). Mostly target state; what exists today is in MEMORY.md |
| [CLAUDE.md](CLAUDE.md) | How to work here: commands, golden rules, branch and deploy rules |
| [OUTLINE.md](OUTLINE.md) | One-page overview |
| [MEMORY.md](MEMORY.md) | Current state, M0 status, history |
| [docs/content/STYLE.md](docs/content/STYLE.md) | Content style guide |
| [docs/agents/](docs/agents/) | Role prompts for the content pipeline |
| [content/ib/SOURCES.md](content/ib/SOURCES.md) | Syllabus provenance |

Built from the approved plan, a local file outside the repo: `~/.claude/plans/as-you-may-know-eager-sunset-of-e7fe6818-1289-4005-a3e1-5796e392569c.md`. Facts established in M0 (2026-12-06) supersede the plan where they differ and are marked "M0 fact".

Sections: 1 Product · 2 Decisions · 3 IB coverage map · 4 Play loop · 5 Architecture · 6 Visual and UI · 7 Branch and deploy · 8 Milestones · 9 Quadruple check · 10 Tripwires and approvals · 11 Risks

---

## 1. Product

**Farm Bots: Archipelago** is a browser game in which a solo learner writes real Java 17 to automate **Bossy**, a confident-foreman panda whose drone-pack the player's `drone.*` calls control. The world is a 3D archipelago: the Home Farm hub plus 8 themed islands, loaded on demand. Together they cover the 77 in-scope understandings of the IB Diploma Programme Computer Science guide (first taught August 2025, first examined May 2027) at SL and HL: every programming-related one plus the Theme A extras (§3).

- Player code compiles and runs server-side in Vercel Sandbox on the free Hobby tier. The browser replays the returned frame stream in a 3D scene of islands floating above the clouds (blocky, approved 2026-12-13, §2 "Screen look" and "Art"), with a live inspector and a step debugger.
- Java objectives pass or fail only on hidden randomized tests, javac-AST structure checks and operation counting, so hard-coding cannot pass. SQL and logic-gate tasks are checked in the browser against reference result sets on seeded variants and full truth tables (§5.7).
- Mechanics are adapted from the Steam game *The Farmer Was Replaced* (TFWR): unlocks earned by progress (here paid by passing challenges, not by a research tree), puzzle crops, step debugger, seeded benchmarks with personal bests. Mechanics only: never its name, art, levels or look.
- No accounts. Progress lives in the browser, plus an export/import save file. Hosting and execution cost $0 by construction.

### Invariants

1. **Java features unlock by concept**, paid by passing the concept's gate challenge (§2 "Coins and power"; once research-tree style). Example: `java.arraylist` unlocks at Market Town. Using a locked feature is a Gate error that says "unlocks at <island>" and names the unlocking objective. The v1 beginner allow/forbid lists no longer apply.
2. **Player-facing Java follows [docs/content/STYLE.md](docs/content/STYLE.md):** IB-style Java 17 with no `var`, records, lambdas or streams, and none of the newer syntax STYLE.md §1 bans.
3. **The player edits only player files:** the run() body for challenges graded on Bossy's actions (`wrapper: "strategy-body"`); the Strategy file with its method shells for challenges graded on what a method returns (`wrapper: "none"`: from write-a-helper on, all of Market Town, and the early number challenges, user ruling 2026-12-12); one tab per file on OOP islands (at most 12 files). Never the engine, checks, objectives or infrastructure.
4. **Untrusted code never runs on the Vercel function host.** Production runs player code only in Vercel Sandbox. `LocalRunner` exists for development on the developer's machine; `local` and `mock` throw on Vercel.
5. **Every objective is passable only with its concept** (rules R1-R5, §5.3). Grading never reads `watch()`. In the first full pass (user ruling 2026-12-08, §8), hidden random tests decide; the anti-shortcut guards (fakes, structure rules, the cheater gate) are enforced in the deeper pass.
6. **Zero API renames:** `drone.*` and `farm.*` keep their names; Bossy wears the drone-pack that `drone.*` controls.
7. **Generated, not hand-kept:** registries, catalog, codec order, island gates and the unlock registry are generated, so island sessions can work in parallel without editing a shared file.
8. **No silent fallbacks:** runner misconfiguration throws, and every failure surfaces as a typed status (§5.2). `DemoRunner` is deleted in M1.

### What changed from v1

v1 is the 2026-06 game, preserved at tag `phase0-baseline` (6dc1e65).

| Area | v1 | Now |
|---|---|---|
| Curriculum | 14-concept beginner ladder: 33 objectives, 113 drills, 17 concept tags | 77 IB understandings: 111 objectives, 459 drills, 77 lessons (planned) |
| Java allowed | Fixed beginner allow/forbid lists | Unlock by concept; STYLE.md dialect |
| Checking | Checks read player `watch()` values; engine mutators were public | Hidden randomized tests, structure facts, operation counts, sealed module |
| Mastery | Streak of 3 correct uses | 3 credits across ≥ 2 objectives (unassisted, new `codeHash`); a single-objective concept needs 3 different randomized variants |
| Runner on Vercel | `develop` code (since 6dc1e65): `DemoRunner` default, runs no player code. Live production (2026-06-22 CLI deploy of 235e2e6): `SandboxRunner` default; live runs unverified | Vercel Sandbox only; misconfiguration throws |
| World | 2D grid plus a primitive 3D island (every crop rendered as wheat) | Script-built Blender 3D archipelago driven by real farm state |
| Economy | None: objectives unlocked abilities | Challenges unlock power; coins from farm runs buy only style (since 2026-12-13; the plan of 2026-12-06 had resources plus a research tree) |
| Story | None | One-line island goals in Bossy's voice |

---

## 2. Decisions (user rulings, 2026-12-06; all final)

| Area | Ruling |
|---|---|
| Audience | Solo learner on a public link. No accounts. Progress in the browser **plus export/import save file** |
| Language / level | **Java (Corretto 17)**, **SL + HL**, every programming-related understanding |
| Theme A extras | Binary/hex + logic gates (A1.2), SQL (A3.1-A3.3), ML algorithms HL (A4.2-A4.3), systems algorithms (A1.1.8, A1.3.3, A1.3.6-7, A2.4.2-4). Pure theory (hardware, networks, ethics) is out |
| Depth | **Mastery depth.** Every in-scope understanding gets ≥1 objective with hidden tests, ≥5 drills (predict / trace-table / find-the-bug / write-the-code / flowchart) and a lesson with a worked example. About 110 objectives and 450 drills (estimate) |
| Checking | **Hidden randomized tests + javac-AST structure checks + operation counting.** Hard-coding cannot pass |
| Help | 3 hints, then a line-by-line worked solution after 5 failed runs. Using it marks the objective "assisted", with no mastery credit until a fresh randomized variant is solved |
| Java features | **Unlock by concept** (research-tree style). Using a locked feature shows "unlocks at <island>". Since 2026-12-13 a feature is paid for by passing its concept's challenge; there is no research tree (row "Coins and power") |
| Progression | **Persistent farm + resource economy + research tree** (Java features, drone-pack upgrades, field size, island bridges, cosmetics). Fun and balance numbers are the user's call at playtests. Since 2026-12-13: challenges unlock power and farm coins buy style, in place of the resource economy and research tree (row "Coins and power") |
| Mechanics adapted | Research tree, puzzle crops (size-graded melons = sorting, merging gourds = flood fill, petal flowers = max, companion planting = hash maps), step debugger with breakpoints + trace tables, seeded benchmarks + local personal bests. Since 2026-12-13 the research tree's role passes to challenge-paid unlocks (row "Coins and power") |
| World | **Archipelago**: Home Farm hub plus themed islands loaded on demand. Island order: **SL first, then HL wings** (§3) |
| Story | Light: one-line island goals |
| Mascot | **"Bossy"**, a confident-foreman panda (from the GitHub handle BosssyPanda). **Wears a drone-pack that `drone.*` controls**, so there are zero API renames |
| Art | **Blocky golden hour**, settled 2026-12-13 (row "Screen look": "Approved, build it in (rec)"). The island, its buildings, the crops and Bossy are built in code from blocks (look-samples commit 6362a5d, ported under `components/world/blocky/`). Block colours come from `PALETTE` in `components/world/blocky/grid.mjs`; sky and light colours come from the presets in `components/world/blocky/shared/timeofday.mjs`. Screen colours and fonts: §6.1 and §6.4. Until 2026-12-12: **Golden Hour Diorama** (stylized realism) |
| Panda build | **Blender by script** (headless `blender -b -P`, reproducible). The user approves turntable renders before Bossy ships |
| Cursor | Tile hover + click-inspect (`[x][y]`, crop, growth %, moisture; pin with `farm.tileAt(x, y)`). Bossy looks at the cursor and reacts to pets. Living world (sway, birds, ripples). Orbit/zoom/pan + click-to-focus + keyboard. **No click-to-plant**. Status: not in the first port slice; built after it; each feature with a founder look check. A pet is the player petting Bossy with the cursor, and his blips follow the sound setting only, never reduced motion (coordinator reading, 2026-12-13, of the 2026-12-06 sounds answer, §6.5 "Voice") |
| UI | **Foreman's kit** (row "Screen look", 2026-12-13: "Foreman's kit"): Bossy the foreman's own things, over a world that fills the window (§6.4). The kit and the Fredoka lettering are the look of the whole game; warm-dark and Fraunces are retired (row "Panels"). New screens: Title, World Map, Results/unlock reveal, Growth tree (skill map; there is no research tree screen, row "Coins and power"), Settings, Java codex. **Tailwind v4** (replaces 1,835 lines of plain CSS); the kit's own CSS module copies `kit.css` and `ui.css` exactly. On Run the code clipboard folds to its tab by itself and comes back afterwards; a fold or open by the player sticks (row "Clipboard on Run", "As approved: folds on Run (rec)"). Until 2026-12-13: docked cockpit + focus mode |
| Devices | **A website for laptops and desktops only** (user ruling 2026-12-07; replaces "desktop-first, phone-lite"). Windows at least 1024 px wide; a narrower window shows a short notice asking for a laptop or desktop. No phone layout, phone testing, native app, Xcode or simulators |
| Code execution | **Vercel Sandbox, free Hobby tier.** Snapshot image, bot protection, rate limits. $0 by construction |
| Local dev | **Amazon Corretto 17** (matches the sandbox) |
| Blender control | Scripts plus the live MCP bridge. Update the add-on with `uvx mcp-for-blender install-addon`; the user clicks "Start MCP Server" when live inspection is needed |
| Repo home | Commit the staged work, clone to **`~/Developer/farm-bots`** (out of iCloud) and continue there. The iCloud copy stays untouched as a backup |
| Disk | Scan first; **each deletion approved individually** |
| Shipping | At each milestone: GitHub push + private Vercel preview. **Production only on explicit go-ahead** |
| Order | **M1 foundation → M2 playable Home Farm slice → one milestone per island.** Since 2026-12-07, M2 work runs in parallel lanes while M1 finishes ("Parallel lanes" below). No hard deadline |
| Syllabus source | Cross-checked transcriptions (official PDF unavailable) |
| Title / URL | **"Farm Bots: Archipelago"**. Add a free `farm-bots-*.vercel.app` alias at the production ship; the old `marketmayhem-indol` link keeps working |
| Bossy voice | **Synthesized gibberish blips** (Web Audio, no files). Pitch rises on success, grumbles on error. Mutable |
| Time of day | Opens at golden hour (row "Screen look": the approved look). On the island screen, the Sky plate:<br>- picks golden hour, day, dusk or night;<br>- switches the day cycle on or off (golden → dusk → night → day over 120 s);<br>- sets the weather to clear or rain.<br>Until 2026-12-12: fixed golden hour by default, with an optional slow day/night cycle in Settings |
| Editor | **Autocomplete for `drone.*`, `farm.*`, island APIs and unlocked Java**, with hover docs linking to the codex. Locked features stay hidden |
| Onboarding | **About 3 min Bossy-guided first run**: panel tour, first line of Java, first plant, first unlock. Skippable and replayable |
| Repo visibility | **Stays public** (accepted: reference solutions and hidden tests are readable on GitHub) |
| Old saves | **Fresh start** with a one-time notice. v1 keys are backed up for one release, then dropped |
| Java install | **No-password user install**: official Corretto 17 archive into `~/Library/Java/JavaVirtualMachines`. URL and size shown before the download |
| Play loop | **Objectives run on seeded scenario plots** (repeatable hidden tests; each first pass pays resources). **The persistent Home Farm runs the player's own automation** (the idle-earning loop). Both feed the research tree. Since 2026-12-13: a first pass pays XP and unlocks, and farm runs pay coins for style (§4) |
| Rate limit | Hobby's single WAF rule: 60 requests per 60 s per IP on `POST /api/run`, applied via CLI **after showing the user the exact rule** |
| Save integrity | Editable browser saves accepted (no server signing) |
| Bossy outfit | **Foreman kit**: hard hat, work vest, clipboard, plus the drone-pack |
| Panels | **Solid surfaces, never glass or blur.** The Foreman's kit is the look of the whole game:<br>- paper `#FAF4E6` with ink `#2B1D14` (14.86:1) and muted `#6B5A4A` (6.01:1);<br>- cream `#FFF6E3` on plank wood `#95623A` / `#8D5C36` / `#855631` (4.78 / 5.26 / 5.79:1);<br>- ink on steel `#B7BDC4` (8.61:1) and on gold `#FFD27A` (11.45:1);<br>- stamp green `#2F7D3A` and red tag `#B4401F` on paper (4.65 / 5.18:1).<br>Warm-dark `#211B16` and Fraunces are retired. Title, World Map and Settings are not yet converted to the kit, stay private until they are, and each conversion gets a founder look check. Until then their accent buttons keep dark `#1A0F0A` text (white on `#E0653C` measures only 3.02:1) |
| Hardware floor | **Apple Silicon M1 and newer** (dev machine: M2, 8 GB). Gate the High tier at p95 ≤ 12 ms per frame on the M2 (M1 headroom estimate). Lite/Medium tiers ship but are tested by emulation only |
| Superseded files | **Delete** (recoverable from git): 2D pixel-art handoff folder + zip, `island*.html` prototypes, `PixelFarm.tsx`, unused Rive dependency, the 4 unused Quaternius GLBs (after M2 replaces them), the two AI reference MP4s |
| Music | **Re-encode** the 21 tracks from 192 kbps MP3 to about 112 kbps AAC (about 40% smaller); originals stay in git history |

M0 facts on this table (2026-12-06): 3.02:1 is ink `#F7EFE2` on `#E0653C`; pure white measures 3.44:1 and `#1A0F0A` 5.46:1, so the ruling (dark text on accent buttons) stands. The fifth drill slot is category-dependent (§5.8). The milestone plan (§8) counts 111 objectives and 459 drills.

Rulings made after plan approval (same rules: final until the user changes them):

| Date | Area | Ruling |
|---|---|---|
| 2026-12-06 | Golden snapshot | **jlink + CDS runtime** built from the pinned Corretto 17 archive replaces the dnf-installed JDK (§5.2). Spike S1: the dnf image misses the 3 CPU-s per-run budget (mean 3.10 on the real workload); the jlink image passes (mean 2.18) at half the size ([docs/spikes.md](docs/spikes.md)) |
| 2026-12-06 | Player Java | Also never in player-facing code: method references (`::`), switch expressions and arrow labels, text blocks, `instanceof` pattern matching, sealed types ([STYLE.md](docs/content/STYLE.md) §1, §11 Q1) |
| 2026-12-06 | Player Java | No nested, local or anonymous classes: one top-level type per file, at most 12 files ([STYLE.md](docs/content/STYLE.md) §1). The Gate rejects each with a message naming the feature |
| 2026-12-06 | `watch()` caps | Per run: at most 32 distinct names; each value is cut to 120 characters, ending in "…". Still display-only and never graded; the envelope's 2 MB cap applies on top (§5.3) |
| 2026-12-07 | Devices | A website for laptops and desktops only: windows ≥ 1024 px and a short notice below that; no phone layout, phone testing, native app, Xcode or simulators. Browser tests run at 1024, 1440 and 1920 px (§6.4, §9) |
| 2026-12-07 | `watch()` name length | Each name is cut the same way to 40 characters; names that match in their first 40 characters are one watch. Stops a computed name from pushing frames out of the envelope (§5.3) |
| 2026-12-07 | Library imports on beginner islands | Auto-import. In `strategy-body` mode the hidden line-1 prefix adds a single-type import for every `java.util` type the game teaches, locked or not, derived from the Gate's allowlist. Players write `ArrayList<Integer> list = new ArrayList<>();`, and a still-locked type gets the Gate's "unlocks at" message. Line numbers stay exact. Wrapper `none`: players write their own imports (STYLE.md §1) |
| 2026-12-07 | 25-line program limit | Applies to drill programs and lesson worked examples only. Objective starters and reference solutions may be longer (STYLE.md §11 Q2) |
| 2026-12-07 | Content style rules | The rules drafted in STYLE.md §1-§8 are approved as written. They cover formatting, per-slot command terms, lesson layout, distractors, at least 2 fakes for every objective, message shape, hint order, and Bossy's tone with its everyday-verb carve-out (STYLE.md §11 Q7) |
| 2026-12-07 | Parallel lanes | M2 work starts now while M1 finishes, in 3 lanes plus in-session helpers. **backend:** engine, runner, saves and content, on `m1-foundation`, then `m2-backend`. **art:** Bossy and the world asset kit, on `claude/m2-art-efa1a3`. **play:** UI, 3D world and testing, in `m2-home-farm` lanes. Each lane owns a disjoint set of paths (CLAUDE.md, "Lanes"). This replaces "parallel sessions after M2" and the single serial platform session: backend and play are the two platform writers until the reconciliation merge (§7) |
| 2026-12-07 | Branch protocol | A pushed branch is updated by merge only, never rebased, because a rebase needs a force-push. Lane PRs merge into `m2-home-farm` with merge commits after CI and an ownership check; the coordinating session holds that merge. `m1-foundation` reaches `develop` by merge at M1 step 12. Nothing reaches `develop` or `main` without the user's milestone yes |
| 2026-12-07 | Shared machine | One heavy job at a time on the dev Mac: engine build/test/verify, vitest, tsc, `next build`, Playwright, Blender. Each takes the shared lock `~/Developer/.farm-bots-heavy.lock` (`lockf -k -t 1800`) after a memory gate: pressure level 1, or 2 while swap-ins stay under 20 MB/s. `VITEST_MAX_WORKERS=2`; at most one `next dev` and one Playwright Chromium; javac capped at 512 MB. Engine timing tests and live sandbox smokes run in quiet windows announced 10 min ahead |
| 2026-12-07 | Run wait | Bossy prep plus a timer. Bossy plays Scan while the rotors spin up. The pack light pulses `#FFD27A` once per 1,000 ms, and stays steady under reduced motion. The run bar reads "Checking your code · 3.2 s" with the real elapsed time, and Stop cancels. **One server reply per run (no streaming):** contract v2 is unchanged (§5.5) |
| 2026-12-07 | Currency | Each crop is its own resource (wheat, corn, pumpkin, carrot). Research costs a mix of crops, an objective's first pass pays a crop bundle, and the top bar shows one icon and count per crop. Numbers are set at balance checkpoint C1 (§5.6). **Superseded 2026-12-13** by row "Coins and power" |
| 2026-12-07 | Camera | The default and Home views tilt 50°, framing the active field plus a 1 m border. Players can still tilt 25-65° (§6.6). Superseded 2026-12-13 by row "Camera (approved sample)" |
| 2026-12-07 | Bossy body | Stylized real: real panda anatomy, fur and markings. The head is about 33% of the height, and the eyes are about 20% larger than life, so expressions read at about 100 px tall (§6.5) |
| 2026-12-07 | Click feel | Tactile. A press sinks 2 px with a soft 40 ms click sound and springs back in 150 ms; hover lifts 1 px with a warm `#FFD27A` glow. Reduced motion and mute always override (§6.4) |
| 2026-12-07 | Updates | Report each piece as it lands: screenshots or renders plus a two-line note the moment it works, with its style questions asked right then |
| 2026-12-07 | Play bootstrap | three stays 0.187.0, accepted although v1 renders 1.0-1.5% darker on it. `eslint.config.mjs` stays untouched: the GSAP boundary is enforced by flags plus the guard test `tests/qa/gsap-boundary.test.ts`. Load speed is measured with web-vitals 6.2.3 plus summed long-task TBT (headless Chrome, 4x CPU slowdown); since 2026-12-12 Lighthouse CI runs on top (row "Proof gate"). `eslint-config-next` stays 16.2.9 |
| 2026-12-08 | Recursion objectives | The 3 v1 recursion objectives (Mastery Garden, Recursive Factorial, Recursive Power) are ported in M1 to Hedge Maze, following the coverage map (§3). They stay in M1's objective list; once islands unlock in order (from M2), they arrive with Hedge Maze in M10 |
| 2026-12-08 | Island access (first pass) | Every island is open from the start, and the map highlights the next island in §3's order: Home Farm, Market Town, Harbor Warehouse, Clockwork Workshop, Archive Tower, Signal Lighthouse, Windmill Works, then the HL Hedge Maze and Observatory. IB classes teach topics in their own order, so a student can go straight to this week's topic. Gating (bridges, research) waits for the deeper pass. Superseded in part on 2026-12-12 (row "Locked islands"): an island without its real look is locked "coming soon", its lessons included. **Superseded 2026-12-13** by row "Island chain". The order it names changed on 2026-12-22 (row "Island order") |
| 2026-12-08 | Breadth-first | The first full pass covers all 9 islands as simple playable scenes, and every in-scope IB concept with a short lesson plus one challenge checked by hidden random tests. Drills, worked solutions, the anti-shortcut guards (fakes, structure rules, the cheater gate) and detailed art move to the deeper pass; the IB correctness review stays. The 50-seed check on every reference stays in the first pass. Go live after the first full pass, which takes over M1 step 12's production ask. This overrides the M2 vertical-slice order (§8). Reconfirmed by the user on 2026-12-12 (coordinating session, 13:01Z): everything first, then the spectacle. Superseded in part on 2026-12-12: islands are shown only with their real look (row "Locked islands"), and go-live is Home Farm first (row "Go-live"). On 2026-12-13 the order of the passes stands, the short lesson becomes 4 to 6 steps (row "Lessons"), and go-live is again after the first full pass (row "Launch scope") |
| 2026-12-12 | Proof gate | Browser proof runs at 1024, 1440 and 1920 px only, never 320 or 768 px: Playwright, axe at WCAG 2.2 AA, and Lighthouse CI with the desktop preset on top of web-vitals 6.2.3 and long-task TBT. Lighthouse budgets (`lighthouserc.json`, median of 3 runs): LCP < 2.5 s, CLS < 0.1, TBT < 200 ms, script ≤ 150 KB on the landing page and ≤ 300 KB on every other route; web-vitals adds INP < 200 ms. Replaces "not Lighthouse" (2026-12-07) and, for this project, the 320 and 768 px widths in the user's global rules (§9). Given in the coordinating session at 11:49Z |
| 2026-12-12 | Pace | 3 lanes with lighter checks: one quick, blocker-only reviewer per PR, run as a single agent, never a multi-agent review workflow. The existing lane sessions continue, resumed by message, and stopped helpers resume where they stopped. Given in the coordinating session at 11:49Z |
| 2026-12-12 | Dec 11 environment work | Folded in: `.mcp.json` starts the MCP for Blender server (mcp-for-blender 2.5.2, telemetry off) only in this project, and the play lane ports the Dec 11 proof-gate branch's Lighthouse config and `perf:budget` script at desktop widths. The Dec 11 card to fix the v1 screen's axe defect and slow loading is dropped: the rebuild replaces that screen. Given in the coordinating session at 12:00Z |
| 2026-12-12 | Early number challenges | Fill-in methods. A challenge that only computes a value before players have if-statements and loops (division, remainders, digits) shows a small method with its signature; the player writes the return line, and hidden tests call it with random inputs (`"wrapper": "none"`, a harness-called `requiresMethod` rule). Covers split-the-harvest, valve-check and decode-the-code, and the early number challenges of the full concept pass |
| 2026-12-12 | Look bar | The remake's look so far is not good enough. The bar is the best professional real-time 3D web work: research the strongest published examples and how they are built, never guess. Given in the coordinating session at 13:07Z and 13:20-13:29Z |
| 2026-12-12 | Art style | Open between blocky and realistic. The user picks from two live browser samples of Home Farm, and look work in the lanes waits for the pick. Reopens the Art row (2026-12-06) and §6.1. Given in the coordinating session at 13:01Z-13:16Z. Settled in practice on 2026-12-13: the user approved the blocky Home Farm look to build into the game (row "Screen look") |
| 2026-12-12 | Setting | All 9 islands float in the sky above the clouds. Given in the coordinating session at 13:16Z |
| 2026-12-12 | Motion | A living world, a cinematic camera, big reactions to the player's code, and a changing sky and weather. Reopens the Time of day row (2026-12-06). Given in the coordinating session at 13:16Z |
| 2026-12-12 | Save scope (first pass) | Progress first. M1 step 9's SaveV2 carries passes, mastery credits, recaps, the worked-solution unlock, saved code per challenge, drill progress, settings, export/import and the old-save notice. Its schema keeps the slots for crops, research and the persistent home farm, which arrive with the deeper pass and balance checkpoint C1, so no save migration is needed later; the top bar shows no crop counts until then. Given in the backend session. **Superseded 2026-12-13** by row "Save scope (launch)"; the parser rejects unknown keys, so the new facts need schema 3 and a migration after all |
| 2026-12-12 | Crash runs | Runs that crash (`runtime_error`, `memory_limit`) or loop forever (`time_limit`) count as failed runs for the help flow when the code changed, so a stuck player still gets the recap and the worked-solution unlock. They move only the help counters (`failedRuns`, the solution unlock, `failStreak`, `recapDue`); passes, mastery, saved code and the world stay untouched, so nothing can be wiped (bug C15). Runs that do not compile never count. Given in the backend session |
| 2026-12-12 | Island build order | Every island from now on: (1) an exact brief the user approves; (2) the island built alone as its own live page, at full effort; (3) the user looks at it live; (4) only then it goes into the game. This replaces the island concept renders gate (§10). The order of the passes stays (row "Breadth-first"). Given in the coordinating session at 13:50-13:59Z |
| 2026-12-12 | Locked islands | Until an island's real look is built (row "Island build order"), the island shows in the game as locked, "coming soon", and its lessons and challenges stay locked with it. No stand-in scene is ever shown to the user or to players; the lanes may keep plain stand-ins privately to test an island's mechanics, outside the island build order. All 77 lessons and their hidden-test challenges are still built first. Supersedes, as to what is shown, "all 9 islands as simple playable scenes" (row "Breadth-first") and "every island is open from the start" (row "Island access"). Given in the coordinating session ("Locked, 'coming soon'") and confirmed in the backend session ("Locked with the island"). Since 2026-12-13 the live link waits for all 9 islands (row "Launch scope"), so no player meets an unbuilt island: the live game never shows "coming soon", only private preview builds do ("Yes, previews only (rec)", 2026-12-13) |
| 2026-12-12 | Go-live | Home Farm first, then grow. The public link switches to the new game once Home Farm has its real look and its lessons work on a preview the user has checked; each other island unlocks as its real look is finished. Every switch needs the user's own go-ahead. Supersedes "go live after the first full pass" (row "Breadth-first"). Given in the backend session. **Superseded 2026-12-13** by row "Launch scope": the approved universe plan v2 is one launch with all 77 topics |
| 2026-12-12 | Joining the lanes | The new engine (`m1-foundation`) and the new screens (play's branches) join on the preview link the user checks when the new screens are ready: the reconciliation lands with play's cutover, when play's screens take `/`. The v1 page and its write-the-line drills go then, each deletion with the user's own yes. Given in the coordinating session ("When the new screens are ready") and confirmed in the backend session |
| 2026-12-13 | Universe plan v2 | The user approved the universe and lesson plan, version 2, as the plan the lanes build from ("Approved as the plan (rec)"). It lives in the coordinator's handoff folder, outside the repo; the rows below record its binding rules. Its drafted figures are approved as drafted ("Approve as drafted (rec)") and tuned at balance checkpoint C1; every number lives in `content/economy/params.ts` (U1). Its open items and coordinator readings still go to the user one by one. Given in the coordinating session, like every 2026-12-13 row unless marked |
| 2026-12-13 | Launch scope | One launch with all 9 islands and all 77 concepts; the public link switches after the first full pass, with the user's go-ahead. Her 2026-12-07 rulings "All 9 islands + every concept (rec)" and "After the first full pass (rec)" stand; on the re-sized total (about 46 rounds) she answered "Keep everything at launch (rec)". Supersedes the 2026-12-12 row "Go-live" |
| 2026-12-13 | Island chain | Islands open in game order, one line (§3's order): an island opens when 75% of the previous island's gate challenges are passed, rounded up, test-out passes included ("Pass most of the island before (rec)", "One line, game order (rec)"). Home Farm is open from the start, and an opened island never closes. Gate counts derive from content (`lib/game/islands.ts`, U1). Supersedes the 2026-12-08 row "Island access" |
| 2026-12-13 | Gate challenge | Each concept's gate challenge is the one its lesson teaches, first in its island's `objectives` list ("The one the lesson teaches (rec)"). Its first pass, helped or not, lights the concept's node, counts toward the island gate and pays the concept's unlocks; later challenges of the concept are extra challenges |
| 2026-12-13 | Test-out | Per topic, on open islands only ("Test out per topic (rec)", "Open islands only (rec)"): passing a concept's gate challenge before finishing its steps tests out of it. Its steps are marked skipped and pay 0 XP; the challenge still pays. There is no whole-island placement test |
| 2026-12-13 | Lessons | Each concept is 4 to 6 short Bossy steps (Watch, Predict, Tweak, Fill, Fix, Write), with the old lesson text as the reference card beside them, then the gate challenge ("Bossy walks you through small steps (rec)"). Watch, Predict and Fill are checked in the browser from answer keys made by running the real engine; Tweak, Fix and Write run on the server (U2 to U4). A lesson may mix both kinds ("Allow both (rec)"). Replaces the short lesson of the 2026-12-08 row "Breadth-first" |
| 2026-12-13 | Coins and power | "Lessons unlock power, harvests buy style (rec)": commands, Java features, crops, machines and field sizes unlock only by passing challenges; coins come only from the player's own farm runs and buy only style (16 skins, 18 decorations). Coins replace the per-crop resources and the research tree as the way to buy power. There is no research tree: the growth tree (the skill map), lit by passed lessons, takes its place ("Yes, growth tree replaces it (rec)", 11:1x HKT). Supersedes the 2026-12-07 row "Currency" |
| 2026-12-13 | Rewards and habit | XP and levels up to 50 (titles only, never power); a daily goal of 30, 60, 100 or 200 XP (default 60); a streak with a 15-XP bar, earned freezes, a rest day and a comeback day; Daily Review with Predict and Fill cards only ("Predict and Fill (rec)"); a collections album; personal bests per challenge from the visible case's ticks and counted operations. Farm runs pay in full for the first 4 a day, 25% for runs 5 to 10, then nothing ("Pay shrinks through the day"). The crop counter shows this run's harvests during a run and lifetime harvests at rest ("This run, then lifetime (rec)") |
| 2026-12-13 | Launch toys | All 10 crops and all 14 machines are in the launch, each arriving with the island that pays it ("All 10 crops, all 14 machines (rec)") |
| 2026-12-13 | Save scope (launch) | Everything at launch: XP, daily goal, streak, coins, cosmetics, album, unlocks, bests, the persistent farm and step progress arrive as save schema 3, with a tested 2-to-3 migration (U1, §5.6). Saves of the current live (June) game start fresh with one notice ("Fresh start + notice (rec)", 2026-12-06). Supersedes the 2026-12-12 row "Save scope" |
| 2026-12-13 | Recursion | Recursion (B2.4.5) shows "Passed" only: its Mastered stamp stays locked until the recursion structure rule exists ('"Passed" only (rec)'). Its Watch step lights the calling lines with live `watch(n)` values ("Lit lines + live values (rec)"). Changed later on 2026-12-13: the run-time recursion check is built before the launch ("Yes, before launch (rec)"), as the first slice of the step debugger (U12): method-entry probes prove that the graded method's call cycle really re-entered itself during the hidden cases, which the static `requiresRecursion` rule cannot (§5.3). Once it lands, Mastered works on recursion as everywhere else and "Passed" only ends. Direct recursion, mutual recursion and a recursing helper all count (engineering) |
| 2026-12-13 | Step debugger and lit lines | The step debugger is in the launch ("In the launch (rec)"), as the fast tracer plus checker (2026-12-06 row "Step debugger"). Normal runs carry no line data ("No moving highlight (rec)"): lit code lines belong to Watch steps and the step debugger only |
| 2026-12-13 | Server plan | Free now; the paid plan ($20 a month) is decided at go-live ("Free now, decide at go-live (rec)"). Every run keeps a fresh sandbox |
| 2026-12-13 | Decorations | Many copies, each bought again at its price ("Many copies (rec)"); 12 placement slots at the start, 6 more per opened island, 60 at most. Five set rewards, one of a kind, never sold, placeable: Golden Scarecrow, Brass Windsock, Wardrobe Mirror, Stone Path, Archipelago Flag ("Keep the five (rec)"). Skins: the 16-skin mix stays ("Keep the mix (rec)") |
| 2026-12-13 | Home Farm order | The coding basics come first, then the six thinking topics (B1.1.1 to B1.1.4, B2.1.3, B2.1.4), so B2.3.1 Sequence is Home Farm's first concept and the centre of the skill map ("After the coding basics (rec)"). The six thinking-topic challenge designs go to the user together with the Home Farm content batch ("All six together (rec)") |
| 2026-12-13 | Signal Lighthouse | Java-form challenges now; the circuit simulator and the drag-and-wire board join later as a second way to do them ("Yes, Java form now (rec)") |
| 2026-12-13 | Screen look | "Foreman's kit": wooden signs, code on Bossy's clipboard, stamps, and a painted wooden plank Run button. The Home Farm look (the blocky island and big-head Bossy) is approved to build into the game ("Approved, build it in (rec)"), which is not a go-live approval. Play lane |
| 2026-12-13 | Script limits | Gzipped transfer size: at most 150 KB of JavaScript on the title page's first load and 300 KB elsewhere, plus at most 400 KB loaded afterwards ("Two limits (rec)"). The code editor has its own limit of 1,200 KB, downloaded when the player reaches for the code (§6.3 "Loading"); the SQL engine downloads only when the player opens a first SQL challenge |
| 2026-12-13 | Pace | 4 lanes; routine helper work on the cheaper model ("Steady: 4 lanes (rec)"). Replaced the same morning by "Critical path only (rec)": the engine and play lanes keep going with at most 2 helpers each, aimed only at Home Farm playable in the real game; the challenges lane finishes checking its drafts, then parks; no new island art after Harbor Warehouse is assembled; the coordinator reports the weekly allowance every hour and stops everything at 85% |
| 2026-12-13 | Market Town look | The Market Town live sample is approved to build into the game after Home Farm, with this look (look-samples commit aca2f84, "Approved, build it in (rec)"; not a go-live approval). Its sorting demo keeps a slow first pass and a fast finish, about 22 s in all ("Keep it: slow start, fast finish (rec)") |
| 2026-12-13 | Harbor Warehouse look | The Harbor Warehouse still scene is approved as the look ("Approved as the look (rec)", look-samples commit 4c8a1e6): the island, crane, lanterns and blue-hour light stand; movement and the run are built on top later, parked under the pace ruling; not a go-live approval. Its teaching stage is one Loading Dock (a crate pit for stacks, a rail of hooks for linked lists, four boats in a channel for queues) whose shuttered back wall opens later for hash tables and trees ("One dock, wall opens later (rec)") |
| 2026-12-13 | Home Farm thinking challenges | Home Farm's six thinking-topic challenges go into the game with the next content merge, after the coding basics ("All six fit (rec)"): safe-reading, bug-hunt, field-setup, hay-pyramid, follow-the-chart and test-the-packer. The user may still change their wording or difficulty after playing them |
| 2026-12-13 | Single-key shortcuts | Settings gets a "Single-key shortcuts" switch, on by default, so speech-input users can turn the single-letter keys off (WCAG 2.1.4; "Yes, switch in Settings, on by default (rec)"). Engineering: it is saved in the save's `settings` as `input.singleKeyShortcuts`, and a missing key means on |
| 2026-12-13 | Topics without an unlock | Passing a topic's gate challenge always pays XP and lights its spot on the growth tree; only some topics also unlock a power (a crop, a machine, a bigger field; 4 of Home Farm's 12). The others give XP and the lit spot only, with a plain results card and no extra reward ("XP and the lit spot only (rec)") |
| 2026-12-13 | Lesson steps and unlocks | A lesson step may use any crop or machine it names, unlocked or not; on the player's own farm each still needs its unlock ("Yes, lessons may use anything (rec)"). So step runs skip the unlock gate and farm runs keep it (U2, U5, U6) |
| 2026-12-13 | Public repo hygiene | The home-folder path in `.claude/plugin-install-audit.md` is replaced with a neutral one going forward; older commits keep it, with no history rewrite ("Replace it going forward (rec)") |
| 2026-12-13 | Camera (approved sample) | "The approved sample's camera (rec)": free tilt from −20° to 80°, zoom 18 m to 140 m, Tour with the underside stop, and 50° during a run (§6.6). Replaces the 2026-12-07 row "Camera" (tilt 25-65°) |
| 2026-12-13 | Not passed | "A quiet note on the clipboard (rec)": when a run does not pass, the clipboard's status turns into a red "Not yet" tag with one plain line under it (for example "3 of 12 hidden tests passed" or "Line 4 does not compile"), and a compile error also marks its line in the code. Run is ready again at once; the stamped results sheet appears only on a pass. Engineering (backend): every typed run outcome gets that one line in beginner words, in `lib/client` |
| 2026-12-13 | Clipboard on Run | "As approved: folds on Run (rec)": the code clipboard folds to its tab by itself while a run or the results card is up, and comes back afterwards; a fold or open by the player sticks (C, Mod+Shift+F or the tab). As in the approved sample (`syncAutoFold` in `shared/ui.js`, look-samples 6362a5d). It replaces the answer given earlier the same morning, "Stays open, fold it yourself (rec)", which rested on a wrong description of the approved screen |
| 2026-12-06 | Test coverage | Dev-only coverage tools approved: `@vitest/coverage-v8` 4.1.9 (web app) and JaCoCo 0.8.16 (engine; agent and CLI jars from Maven Central, checksum-pinned, never committed). Milestone proof packs report coverage against the 80% target |
| 2026-12-06 | Run request size | At most 12 files and 40 KB in total across all files (UTF-8 bytes), inside the 256 KB body cap (§5.5) |
| 2026-12-06 | Mastery, one-objective concepts | A concept with a single objective (all 13 Observatory concepts) earns its 3 credits from passes on 3 different randomized variants of that objective (§5.6) |
| 2026-12-06 | Recap trigger | 3 failed runs in a row on one concept set `recapDue`: the game offers that concept's lesson as a skippable recap; any pass resets the streak (§5.6) |
| 2026-12-06 | Reference seeds | Reference solutions must pass 50 seeds (rule R4), including in M1 step 5 |
| 2026-12-13 | Home Farm look check | The founder saw a real run on the real Home Farm route (the island, signs, clipboard, Run plank and pass sheet): "Yes, carry on (rec)" |
| 2026-12-22 | Island order | "Swap the two (rec)": Clockwork Workshop is island 3 and Harbor Warehouse island 4. Harbor Warehouse asks players to write their own classes, linked lists and trees, and classes are first taught on Clockwork Workshop, so a beginner would get stuck; it is also the IB guide's order (B3, then B4). The chain follows the order (`lib/game/islands.ts`): 75% of Market Town's gate challenges opens Clockwork Workshop, and 75% of Clockwork Workshop's opens Harbor Warehouse. A save that already opened Harbor Warehouse keeps it open (opened islands never close). The map anchors swap too, so the islands still follow each other along the arc. Milestone numbers keep their islands (M4 Harbor Warehouse, M5 Clockwork Workshop). Replaces the order in §3 and in row "Island access (first pass)" |
| 2026-12-22 | IB in lessons | "IB words + small tag (rec)": a lesson explains IB terms and command words in plain language, and its sign carries a small tag such as "IB B2.4.1 · SL" |
| 2026-12-22 | Archive Tower's database engine | "Add it (rec)": sql.js (MIT licence) is Archive Tower's database engine. It loads only when that island opens and stays inside the 400 KB limit for code loaded after the first screen (359,500 bytes gzipped, row "Measuring sql.js"). It is on the approved dependency list (§10), pinned to an exact version when it is added |
| 2026-12-22 | Game extras | 4 extras approved in principle ("First-try combo (rec), Beat your best (rec), Almost-there bars, Surprise crate"). Their numbers and words still need the founder, so none is built yet. A failed run ends a combo and takes nothing away. Crates are never for sale |
| 2026-12-22 | Beginner and lesson-screen words | "Use them all (rec)": the new words for the lesson screens and for the spots where beginners get stuck are used as given. |
| 2026-12-13 | Field plot during a run | "Soil only on the real tiles (rec)": before Run the fenced plot is one full plot of tilled soil; during a run only the challenge's own tiles are soil and the rest of the plot is grass |
| 2026-12-13 | After a pass | "More challenges in a row (rec)": after a pass a Next button leads to the next Home Farm coding challenge; the real challenge list replaces the sample copy; level, coins and XP show and save |
| 2026-12-13 | Pass sheet time row | "Time: 9 ticks (rec)": the row counts the program's time in the game's clock steps (planting 2, moving 1), not "Moves used: 9 of 5000". The sheet leaves the row out whenever a run takes 0 ticks (coordinator ruling, same day) |
| 2026-12-13 | Hidden tests wording | "Hidden tests in both (rec)": a failed run reads "0 of 20 hidden tests passed" and the pass sheet keeps "Hidden tests passed: 20 of 20"; the word "checks" is retired from both |
| 2026-12-13 | Method challenges in the Next order | "Include all 25 (rec)": Next keeps the teaching order through all 25 Home Farm challenges, the 13 method challenges included; on those the island stays still and the pass sheet leaves out the Time row; a way to show what the method returned gets a design the founder sees first, later |
| 2026-12-13 | Home Farm goal lines | "Approve, fix number 4 (rec)": the 25 sign lines in `docs/content/goal-lines.md` as at 7913e8d are approved, with number 4 (valve-check) reworded to "Find a tick's remainder, cycles and odd or even." |
| 2026-12-13 | Plank after a pass | "Next challenge (rec)": the pass sheet's main plank reads "Next challenge"; "Run again" and "Close" stay beside it |
| 2026-12-13 | Failure words on the Printout | "Approve as written (rec)": a failure on a hidden test whose field the island does not show opens "<What went wrong> on another hidden test.", such as "Wrong result on another hidden test." |
| 2026-12-13 | Compiler text label | "Java's message (rec)": the small label above the raw compiler text on a compile error |
| 2026-12-13 | Method challenges on the island | "Results board now, acting later (rec)", direction only, a design first: a wooden board on the island's stage shows one visible test (what went in, what the method returned, what was expected); later, challenges best seen in motion (sorting, stacks, queues) are acted out by Bossy, island by island. Corrected the same day (a coordinator error, told to her): the engine then sent the call, its arguments and the returned value but not the expected value, and some challenges (a sorted list, a method that changes a shelf) have no single expected value; her direction stands and the board's design must show how "expected" appears |
| 2026-12-13 | Next flow and top bar | "Yes, carry on (rec)": the pass sheet with the "+60 XP" chip and the planks "Next challenge", "Run again" and "Close", and the top bar's level and XP bar, are approved as they look |
| 2026-12-13 | All 25 in a row | "Prove all 25 in a row (rec)": an automatic browser run plays Home Farm's 25 challenges in a row with their reference answers on the real page |
| 2026-12-13 | Play lane backup | "Yes, push and open the PR (rec)": the play lane pushed chore/m2-reconcile and opened pull request 7 into m2-home-farm; merging stays a separate yes |
| 2026-12-13 | Pass sheet labels | "Approve all three (rec)": the chip "+N XP", the row "Crops harvested" (shown only when the run harvested something) and the row "Lines of code" |
| 2026-12-13 | Close-out | "Close out cleanly (rec)": get pull request 7 green, collect a hand-over note from each lane, stop at about 80% of the allowance. Lifted the same evening by her typed order "finish then, what we waiting on, maximum speed and effeicny": building resumed, tripwires unchanged |
| 2026-12-13 | Game fonts | "Fix now, Latin letters only (rec)": the 5 Latin font files ship inside the game, so a build never downloads typefaces; other alphabets show in a system font until the game is translated |
| 2026-12-13 | Merge pull request 7 | "Yes, merge it (rec)": pull request 7 merged into m2-home-farm with a merge commit (b5a87ea) |
| 2026-12-13 | This week's allowance | "Run to 95% (rec)": the lanes may use the weekly allowance up to 95% this week (replacing the 85% stop); paid extra usage stays off |
| 2026-12-13 | Lane pushes | "Yes, standing rule (rec)": lanes push their own work branches and open pull requests into m2-home-farm without asking each time, each push scanned first for home-folder paths, emails and keys; never develop or main, never a merge or a deployment without her yes |
| 2026-12-13 | Shown field on ripeness-check and field-grader | "A field where Bossy acts (rec)": the field the player sees on these two challenges is one where a correct program harvests or plants; the hidden tests keep their do-nothing cases, so neither challenge gets easier |
| 2026-12-13 | Measuring sql.js | "Yes, download to measure (rec)": the engine lane may download sql.js 1.17.0's two files (sql-wasm.js and sql-wasm.wasm) from jsDelivr into a scratch folder, only to measure their compressed size; not installed, not run, not added to the repository. Measured: 359,500 bytes gzipped together (22,249 + 337,251), inside the 400 KB limit for code loaded after the first screen; the limit question waits until Archive Tower's page total is known |
| 2026-12-13 | Lesson step voice | "Same as the challenge signs (rec)": every lesson step reads like the challenge signs, with no "I" and numbers as digits ("This code plants wheat on 2 tiles. Change 1 word so the second one gets corn."); it overrides the wording of the brief's scripts A, B2.4.2 and B2.4.5 where they differ. A step's `goal` is its instruction in that voice, not Bossy speaking |
| 2026-12-13 | Tailored wrong-answer notes | "Second pass (rec)": the first pass ships every step with its hints and the automatic messages; the written note for each likely mistake comes later, so the step format has no field for it yet |
| 2026-12-13 | Step size | "Right size, carry on (rec)", after reading the 5 pilot steps: one small idea per step, a goal of 1 or 2 sentences, short hints |
| 2026-12-13 | Teaching rules | "Install none (rec)", after a skill search found nothing fit to install: no skill is added; the lesson lane takes 3 teaching rules as plain instructions: one small win per step, recall over recognition, answer choices of about equal length with the right one moved around |
| 2026-12-13 | Results board look and words | "Wooden signboard (rec)": the board for challenges where Bossy has nothing to act out is a wooden sign on two posts at the bottom left, beside the pass sheet. "Approve all three (rec)": its labels are "VISIBLE TEST", "Returned" and "Expected" |
| 2026-12-13 | Predict goals | "Do not state the number (rec)": a Predict step's goal describes the code without what the question asks the player to work out ("This code moves Bossy, then plants corn. Where does the corn land?") |
| 2026-12-13 | Flowcharts in lesson steps | "Written chart for now (rec)": the first pass ships the 5 flowchart steps with the chart as written lines above the code ("Decision: crates > 0 ?  Yes: ...  No: Output trips"); a drawn chart with boxes and diamonds comes in a later pass and needs a picture slot from the engine and play lanes |
| 2026-12-13 | "Returns" in lesson text | "\"Returns\" everywhere (rec)": lesson steps say "returns" for what a method gives back, never "hands back" ("The method works out 6 / 2 and returns 3."): one word across the lessons, the signboard's "Returned" and Java |
| 2026-12-13 | Methods and flowchart steps | "Right, carry on (rec)": the 62 Home Farm lesson steps stand as written in size and difficulty, subject to the two wording rulings above; she was shown the 11 steps of B2.3.4 and B1.1.4 at 2380689, and 40 of the 62 remain unseen by her |
| 2026-12-06 | Step debugger | Spike S3 failed on speed (20,000 JDI steps: p95 10-13 s against 3 s). Debug runs use a fast statement-level tracer instead: the engine inserts probes into the player's source before compiling, labelled "approximate" in the UI. The exact JDI recorder from spike S3 stays as the test oracle that every tracer trace must match. A short instrumentation spike runs before M2's debugger work; if the tracer cannot match the oracle, the fallback is exact JDI capped at about 4,000 steps (§5.4) |

---

## 3. IB coverage map (77 in-scope understandings; SL first, then HL wings)

The guide has 116 understandings. 77 are in scope: 44 SL+HL and 33 HL-only. The other 39 are pure theory (e.g. hardware, networks, ethics) and out of scope. Codes come from two cross-checked transcriptions ([content/ib/SOURCES.md](content/ib/SOURCES.md)); the codes list will live in `content/ib/syllabus.ts`, the single source of truth. "HL" marks HL-only content. Islands follow the user-approved order (Clockwork Workshop and Harbor Warehouse swapped on 2026-12-22, row "Island order" in §2).

| # | Island | Goal (Bossy's voice) | SL content | HL wing | Codes SL / HL |
|---|---|---|---|---|---|
| 1 | **Home Farm** | "Fields won't plant themselves." | B1.1.1-4 (spec, abstraction/decomposition, flowcharts); B2.1.1-4 (variables/types/scope, substrings, try/catch/finally, debugging); B2.3.1-4 (sequence, selection, loops, methods/scope) | none | 12 / 0 |
| 2 | **Market Town** | "Stalls are chaos. Sort them." | B2.2.1-2 (static vs dynamic, 1D/2D arrays, ArrayList); B2.4.1-3 (Big-O, linear/binary search, bubble/selection sort) | none | 5 / 0 |
| 3 | **Clockwork Workshop** | "Machines need blueprints." | B3.1.1-5 (OOP pros/cons, UML, static vs instance, classes/constructors, encapsulation) | B3.2.1-5 (inheritance + access modifiers, polymorphism, abstract classes, composition vs aggregation, singleton/factory/observer) | 5 / 5 |
| 4 | **Harbor Warehouse** | "Crates in, crates out." | B2.2.3-4 (stack, queue) | B4.1.1-6 (ADTs, singly/doubly/circular linked lists, BST, sets, hash tables / HashMap / HashSet) | 2 / 6 |
| 5 | **Archive Tower** | "Every harvest gets recorded." | B2.5.1 (Scanner/FileWriter/BufferedReader); A3.1.1, A3.2.1-7 (schemas, ER, keys, 1NF-3NF, denormalisation); A3.3.1-3 (DDL/DML, SELECT…JOIN…GROUP BY, INSERT/UPDATE/DELETE) | A3.3.4-6 (aggregates, views, transactions/ACID) | 12 / 3 |
| 6 | **Signal Lighthouse** | "Talk to ships in ones and zeros." | A1.2.1-5 (binary/hex, data representation, gates, truth tables, K-maps, logic diagrams) | none | 5 / 0 |
| 7 | **Windmill Works** | "Keep the mill turning." | A1.1.8 (run-length encoding); A1.3.3 (FCFS / round robin / multilevel / priority scheduling); A2.4.4 (symmetric vs asymmetric encryption) | A1.3.6-7 (control loops, e.g. irrigation thermostat); A2.4.2-3 (SQL injection / XSS, input validation) | 3 / 4 |
| 8 | **Hedge Maze** (HL) | "Find the way out. Then find it faster." | none | B2.4.4-5 (recursion: fractals, tree traversal, quicksort example; write/trace non-branching recursion; maze DFS labelled beyond-syllabus) | 0 / 2 |
| 9 | **Observatory** (HL) | "Predict the harvest before it happens." | none | A4.2.1-3 (cleaning, feature selection, dimensionality); A4.3.1-10 (regression, k-NN, decision trees, metrics, clustering, association rules, Q-learning gridworld, genetic algorithm, perceptron, convolution over the farm grid, model selection) | 0 / 13 |
| | **Total** | | | | **44 / 33 = 77** |

Runtime per island: Java in Vercel Sandbox everywhere, except SQL (in-browser SQLite via sql.js, lazy-loaded) and logic-gate circuits (in-browser simulator). Signal Lighthouse and Archive Tower also include Java objectives, e.g. hex/binary conversion methods and file processing.

---

## 4. Play loop

Since 2026-12-13 (§2 "Universe plan v2"):

1. **Learn:** each concept is 4 to 6 short Bossy steps (Watch, Predict, Tweak, Fill, Fix, Write) with the lesson text as a reference card; each step pays XP once (§2 "Lessons").
2. **Solve:** challenges run on **seeded scenario plots** (repeatable hidden tests). A challenge's first pass pays XP; a gate challenge's first pass also pays its concept's unlocks (commands, Java features, crops, machines, field sizes) and counts toward the island gate. Passes can earn mastery credit (§5.6). Players may test out of a topic on an open island (§2 "Test-out").
3. **Automate:** the persistent **Home Farm** runs the player's own Farm Program; its harvests pay coins (full pay for the first 4 farm runs a day, then less). The world advances only during runs.
4. **Style:** coins buy only skins and decorations; no coin, XP or level ever buys power (§2 "Coins and power").
5. **Travel:** islands open in game order once 75% of the previous island's gate challenges are passed (§2 "Island chain"), reached by a fly-to transition.
6. **Habit:** XP, levels (titles only), a daily goal, a streak and Daily Review cards (§2 "Rewards and habit").

Before 2026-12-13 the loop was: learn from a lesson, solve for resources, automate the farm, research Java features, drone-pack upgrades, field size, island bridges and cosmetics with those resources, then cross bridges to further islands.

Around the loop:
- **Help ladder:** 3 hints; after 5 failed runs a line-by-line worked solution unlocks; viewing it makes the next pass "assisted", which earns no mastery credit until a fresh randomized variant is solved.
- **Puzzle crops:** petal flowers = max (M2), size-graded melons = sorting (M3), merging gourds = flood fill (M10), companion planting = hash maps (M12).
- **Step debugger** with breakpoints and trace tables (§5.4). **Seeded benchmarks** with local personal bests.
- **Practice drills** per code: predict, trace, find-bug, write-code, plus a category slot (§5.8).
- **Story:** one-line island goals in Bossy's voice. **Onboarding:** about 3 min, Bossy-guided (panel tour, first line of Java, first plant, first unlock); skippable and replayable.
- Fun and balance numbers are the user's call at checkpoints C1-C4 (§5.6).

---

## 5. Architecture (target)

### 5.1 Repo layout

```
app/                      routes: / (title), /map, /island/[id], the growth tree (skill map; replaces /research, route name play's), /codex, /settings; app/error.tsx
  api/run/route.ts        runtime nodejs, maxDuration 60: checkBotId (on Vercel) → validate → objective availability → run slot → runner
components/cockpit/       the island screen's Foreman's kit pieces (§6.4; was the docked layout), self-hosted Monaco (multi-file tabs, autocomplete), inspector, trace table, console
components/world/         React Three Fiber scenes, blocky/ (the ported block world, §6.3), Bossy (bossy/machine.ts), crops, interaction, islands/registry.ts, shaders/
components/screens/       title, map, results, growth tree (skill map), settings, codex, onboarding
components/cinematics/    the only folder allowed to use GSAP (§6.4)
content/ib/               syllabus.ts (the 77 in-scope codes, single source of truth) + SOURCES.md
content/islands/<island>/ island.json, targets.json, world.json (play lane; research.ts retired with the research tree),
                          objectives/<id>/{spec.json, lesson.md, starter/, solution/, variants/, fakes/},
                          drills/<ib-code>.ts, verify.lock.json
content/economy/params.ts
engine/src/farmbots/      JPMS module: api/ core/ verify/ harness/ content/ islands/<island>/ debug/ cli/
                          (islands/<island>/ drops the hyphens: home-farm → islands/homefarm/)
engine/tools/             the content tool behind content:lint and content:verify; outside the module, never in the jar
scripts/content/          lib.mjs (spec.json schema), gen.mjs (content:gen), lint.mjs, verify.mjs, tool.mjs; steps.mjs (Tweak/Fix/Write steps, U2) and browser-steps.mjs (Watch/Predict/Fill steps, U3/U4 authoring half)
content/islands/<island>/step-keys.lock.json   the Watch/Predict/Fill answer keys, made by content:verify running the engine (never authored; U3/U4 engine half, built 2026-12-13: scripts/content/keys.mjs and the content tool's keys mode)
lib/game/progress.ts      the single progress reducer (every runtime's verdicts)
lib/save/                 save schema 3 (U1), migrations from schema 2, export/import
lib/runner/               select.ts, local.ts, sandbox.ts, contract.ts (v2)
lib/runtimes/{sql,logic}/ sql.js worker (self-hosted wasm), gate simulator
lib/sim/farmModel         typed-array farm state for rendering and seeking (§6.6)
lib/assets/               contracts.ts, manifest.generated.json
art/                      Blender sources + scripts (art/blender/), manifest, art/review/ approvals
runner/snapshot.json      golden sandbox snapshot id
proof/<M>/                proof pack per milestone
docs/                     content/STYLE.md, agents/ (role prompts), spikes.md
```

- Generated and gitignored: `lib/content/catalog.generated.json` (the full catalog, for the server), `lib/content/registry.generated.json` (the slim client registry: islands, objectives, IB codes and unlocks, never lesson text; U1), `lib/content/challenges.generated.json` (the challenge list the play lane's screens read on the server: each island's id, name and order, and its challenges in island order with title, goal line, briefing, the 3 hints, IB tag, wrapper, starter files and `kind`, which is "method" when the spec declares a method the harness calls and "run" otherwise; 2026-12-13; plus `visibleCall`, `{method, params}` for a method challenge and null for a run one, so the results board names the visible test's call before any run: the method is the first one the spec's HARNESS requiresMethod rules declare, which ContentTests holds equal to what the visible case calls, and `params` are that method's parameter names as the starter declares it, with the rule's types, or content:gen stops) and `ContentIndex.java`. Registries, catalog, codec order, island gates and the unlock registry are all generated. **No hand-kept shared lists.**
- `content/economy/params.ts` holds every game number (XP, levels, daily goal, streak, Daily Review, farm pay, island gate fraction, placement slots; crop values and prices from U9), each with its source; balance checkpoint C1 tunes it.
- Island sessions touch only `content/islands/<id>/`, `engine/src/farmbots/islands/<id>/` and `art/islands/<id>/`. Each shared platform file has one owner. Since 2026-12-07 (§2 "Parallel lanes"), the backend lane and the play lane own disjoint platform paths (CLAUDE.md, "Lanes") and meet at the reconciliation merge.

Fate of the v1 files:
- `engine/*.java` move into the `engine/src/farmbots/` module; `Objectives.java` + `Objective.java` become specs + `<Id>Checks.java`; `engine/solutions/` become `solution/` + `fakes/`.
- `lib/runner/{index,local,sandbox,demo,mock,precheck,stateCodec,response}.ts` become `select/local/sandbox/contract`; `demo` is deleted.
- `app/api/run/route.ts` is hardened; `app/api/objectives/route.ts` is removed (catalog bundled at build).
- `lib/persist.ts` → `lib/save/`; `lib/drills.ts` + `lib/curriculum.ts` → `content/islands/*`; `scripts/engine-verify.mjs` → `engine:verify` + `content:verify`.
- `app/page.tsx` and `components/*` are rebuilt as routes + cockpit; `app/globals.css` → Tailwind v4; `components/IslandFarm.tsx` → `components/world/` (rebuilt).

### 5.2 Execution (Vercel Sandbox, free Hobby tier)

**Golden snapshot G**
- `node24` runtime plus a jlink runtime of Amazon Corretto 17 (user ruling 2026-12-06, §2), installed at `/opt/farmbots-jre` and linked as `/usr/local/bin/java`.
- Built from the Corretto 17 Linux x64 archive, sha256-checked, unpacked in RAM (tmpfs) so only the runtime reaches the snapshot: `jlink --add-modules java.se,jdk.compiler,jdk.jdi,jdk.jdwp.agent,jdk.zipfs,jdk.unsupported --strip-java-debug-attributes --no-man-pages --no-header-files --generate-cds-archive`. Spike S1 measured 0.31 GB and a mean 2.18 CPU-s per run ([docs/spikes.md](docs/spikes.md)).
- Created with `snapshot({expiration: 0})` by `npm run runner:snapshot` (M1 step 7, `scripts/runner/snapshot.mjs`); the id, the Corretto pin, the jlink modules and the `java -version` line are stored in `runner/snapshot.json`. The archive is pinned to Corretto 17.0.21.1.2 linux-x64 with its sha256 (`scripts/runner/corretto.mjs`), the same build as the development JDK; the build sandbox may reach only `corretto.aws`, `*.corretto.aws` and `*.cloudfront.net` (where the downloads are served). The script refuses to overwrite `runner/snapshot.json` without `--replace` and never deletes a snapshot. First G: `snap_WTPLfnjIn4coCIMDFahuZN58nVOm`, 0.308 GB, built in 17 s.
- The engine jar is uploaded per run, so content changes never need a new snapshot.
- Refresh G monthly from the latest Corretto 17 archive (a new pin in `corretto.mjs`, then `runner:snapshot -- --replace`); deleting a superseded snapshot is asked of the user, each time.

**Per run**
1. `Sandbox.create({source: snapshot, vcpus: 1, networkPolicy: "deny-all", persistent: false, timeout: 120 s})`. `persistent: false` fixes bug S9: SDK v2 sandboxes default to persistent.
2. Write `farmbots.jar` (about 0.5 MB) and `request.json`.
3. Run `java -XX:+UseSerialGC -XX:TieredStopAtLevel=1 -Xmx384m -XX:+ExitOnOutOfMemoryError -XX:+DisplayVMOutputToStderr -m farmbots/farmbots.cli.Main <mode>`. stdout carries only the envelope: `DisplayVMOutputToStderr` sends HotSpot's own messages (such as its OutOfMemoryError line) to stderr. Just before player code starts, the engine writes the marker line `farmbots-marker: player code starts` to stderr. `ExitOnOutOfMemoryError` ends the JVM with exit 3 before any envelope is written. The runner maps exit 3 after the marker to `memory_limit`, and exit 3 without it (the compiler ran out of memory) to `compile_error`.
4. Respond, then stop the sandbox in `after()`: the route passes `defer` in RunOptions and SandboxRunner hands it the stop (M1 step 7). A failed stop is logged in one line and never changes the response; the sandbox's own 120 s timeout is the backstop. The command is started detached and the runner kills it itself, so a killed or lost command never reads as exit 0 (bug S4).
5. `outputFileTracingIncludes` bundles the jar, its `engine-hash.json` and `runner/snapshot.json` into the `/api/run` function. Vercel's build makes the jar first: `vercel.ts` sets `buildCommand` to `scripts/runner/vercel-build.mjs`, which on a build image without a JDK 17 downloads the pinned Corretto archive into `node_modules/.cache/farmbots-jdk/` (sha256-checked, reused while it matches), then runs `npm run engine:build` and `npm run build`.

**Budgets and targets**

| Mode | Watchdog / kill | Target |
|---|---|---|
| run | 6 s / 12 s | p50 ≤ 4.5 s, p95 ≤ 9 s (about 60 s before the overhaul) |
| debug | 10 s / 20 s | p50 ≤ 7 s |
| drill | 3 s / 6 s | p50 ≤ 4 s |

A drill is a lesson step's run (U2 stages 2 and 3, 2026-12-13; docs/design/u2-step-runs.md): the engine records the step's reference program on 3 mini-cases, runs the player's program on the same cases with the visible case (case 0) first, and answers with the case 0 replay in `run` and a verdict (`completes`, `matches-goal`). The drill row's budgets and target are not yet measured live: the latency smoke (`test:sandbox` extended to 10 step drills, p50 and p95) needs a Vercel token and an announced quiet window.

**Caps:** frames ≤ 5,000 (watch values delta-encoded); stdout 16 KB; diagnostics 50; debug trace 20,000 steps. The response envelope stays ≤ 2 MB (Node rejects anything over 4 MB).

**Statuses.** Exit codes map to typed statuses: `ok`, `gate_error`, `compile_error`, `runtime_error`, `time_limit`, `memory_limit`, `objective_locked`, `runner_busy`, `quota_exhausted`, `infra_error`. stderr is never shown as a player error.
- The runner decides the status from the exit code and the envelope, never from stderr text. The marker is the one stderr line it reads.
- Exit 0: the envelope's status. A compiler crash is exit 0 with a `compile_error` envelope; the one `farmbots: …` line on stderr is only logged.
- Exit 2: `infra_error`.
- Exit 3: as above. The runner builds that envelope itself: `memory_limit` (diagnostic `memory-limit`) after the marker, `compile_error` (`compiler.crash`) before it.
- A JVM the runner stops (kill timeout, cancel, output past the envelope cap) or cannot start, and an envelope that does not parse or does not echo the request, give `infra_error` (diagnostic `infra-runner`) with the reason (M1 step 6). The client builds its own `infra_error` when the request never reached the server (`infra-network`) or the reply is not a contract v2 response (`infra-reply`) (M1 step 10). An HTTP 429 without a contract body (the firewall's rate-limit page) becomes a client-built `runner_busy` (M1 step 8).
- The run API builds `objective_locked`, `runner_busy` and `quota_exhausted` itself (M1 step 8, `runApiResponse` in `lib/runner/contract.ts`): `runId` null, `objectiveId` echoed, `run` and `verdict` null, one diagnostic (`objective-locked`, `runner-busy` or `quota-exhausted`) and `engineHash` "". HTTP statuses: the engine's statuses 200; a malformed request 400 and an oversized one 413; a bot 403 (an `infra_error` with `infra-request`); `objective_locked` 409; `runner_busy` and `quota_exhausted` 429; an `infra_error` from the runner, or no runner configured, 503; an unexpected exception 500 with a fixed message, its cause logged in one line without player code. The client accepts each run-API status only with its own HTTP status.

**Runner selection** (`lib/runner/select.ts`, M1 step 6): `FARM_BOTS_RUNNER` is exactly `local`, `sandbox` or `mock`; any other value throws `RunnerConfigError`, and the run API answers `infra_error` (503). Off Vercel, unset means `local` only under `NODE_ENV=development` and throws otherwise; on Vercel, unset means `sandbox` (M1 step 7). `sandbox` may be chosen anywhere, given Vercel credentials (the live smoke runs it from the development machine). `local` and `mock` throw on Vercel. `mock` is allowed only under `NODE_ENV=test`, and `MockRunner` cannot be constructed outside it. `DemoRunner` is no longer selected anywhere. No silent fallbacks.

**Release lock** (M1 step 8, `lib/runner/availability.ts`): only a registered objective or exactly `free-plot` runs; any other id answers 400 `infra-request`. A drill names only a registered server-run step (an id in the catalog's `steps`, U2): `free-plot` and objective ids have no drill, and a step id has no run or debug; on the production deployment a step of an island that is not live answers 409 `objective_locked` ("<Island> is coming soon: its steps cannot run yet."). Each `content/islands/<id>/island.json` carries `live`, false until that island's go-live; flipping it is part of the go-live and needs the user's go-ahead (§2 "Locked islands", "Go-live"). On the production deployment (`VERCEL_ENV` exactly `production`) the objectives of an island that is not live answer 409 `objective_locked`; previews and development run every objective, so the lanes can test islands before they go live. The lock does not read the player's save (local, so not a security boundary). The catalog hash in `ContentIndex.java` leaves `live` out, so a go-live never changes the engineHash or G.

**Abuse protection**
- BotID Basic (`botid`, M1 step 8): both halves run only in a build made on Vercel, keyed on `VERCEL`, the switch runner selection reads. `checkBotId()` is the route's first check when `VERCEL` is set at run time; `initBotId` in `instrumentation-client.ts` wraps `window.fetch` before any app code runs when `next.config.ts` baked the build's `VERCEL` into `FARM_BOTS_BOTID` (`on`). Off Vercel (`next dev`, and `next build && next start` for the browser tests) BotID cannot classify and its challenge script does not exist, so neither half runs: a browser half started there failed every run before `/api/run`. On Vercel a `checkBotId` failure is a 500, never a pass. The project's BotID setting is Basic (free).
- Hobby's single WAF rate-limit rule: 60 requests per 60 s per IP on `POST /api/run`. Live since 2026-12-13 as custom rule "Rate limit run API" (path equals `/api/run` and method `POST`, fixed window, keyed by IP, answering 429), published after the user approved the exact rule; it covers production and every preview.
- Request body ≤ 256 KB.
- 8 run slots per server instance (`lib/runner/slots.ts`; Hobby's sandbox concurrency limit is 10): the 9th concurrent run gets 429 `runner_busy` at once, with no queue.
- A 429 from `Sandbox.create`, after the SDK's own retries (up to about 15 s), answers `runner_busy` and is logged in one line with its Retry-After. `quota_exhausted` is defined but not produced yet: no source says which error a spent quota gives, so until one is seen in the logs a spent quota shows as `runner_busy` (if Vercel answers 429) or as `infra_error` with its HTTP status.
- `runner_busy` and `quota_exhausted` show friendly UI.

**Capacity on Hobby:** about 5,000 runs per month (the creation quota binds first), with bursts of about 20 runs per minute. Beyond the quota, runs pause; nothing is billed. Hobby Sandbox quota as cited in the plan: 5 Active CPU-hours, 420 GB-hours of memory and 5,000 sandbox creations per month, never billed beyond that (creation pauses until the next cycle); 10 concurrent sandboxes; 45 min maximum; snapshots supported. Sources: [Sandbox pricing](https://vercel.com/docs/sandbox/pricing), [snapshots](https://vercel.com/docs/sandbox/concepts/snapshots).

**Measured** (M1 step 7 live smoke, 2026-12-13, 10 runs of the real engine on G from the spike S1 laptop, so every SDK call crosses to iad1 and the awaited stop is inside the timing: an upper bound for a function in iad1): end-to-end p50 4.45 s, p95 5.78 s; create p50 0.54 s; Active CPU mean 2.50 s, p95 3.38 s (the 3 CPU-s budget holds on the mean). Memory is billed in 1-minute minimum increments, so each run bills at least 2 GB × 1 min. Per month the CPU quota allows about 7,200 runs and the memory quota about 12,600, so creations bind first. At Pro rates (iad1, pricing page as updated 2026-09-10: $0.128 per Active CPU-hour, $0.0212 per GB-hour, $0.60 per million creations) a run costs about $0.0008: $0.80 per 1,000 runs, 89% of it the memory minimum. Pro's $20 monthly usage credit would cover about 25,000 runs.

**Development:** `LocalRunner` (M1 step 6) runs the same jar with the production flags on this machine's JDK 17: `$JAVA_HOME` when it is a JDK 17, else the one `/usr/libexec/java_home -v 17` names; a JRE or another version is refused. The engine gets an empty environment (PATH, TMPDIR set to its run folder, LANG). Each run's `farm-bots-run-*` folder is removed in `finally`, and the first run sweeps such folders older than 1 h. The runner kills the JVM after 12 s (6 s for a drill), on cancel, or when its output passes the envelope cap, and says why.

### 5.3 Verification inside the JVM (authoritative)

- **Sealed module** `module farmbots`: only `farmbots.api` is exported, so player code cannot reach internals (this kills the v1 `farm.setSignal(...)` cheat). Player sources get `import farmbots.api.*;` on line 1, with no line shift.
- **Isolation layers, in order:** Gate → module encapsulation → a fresh ClassLoader per test case → a microVM with network denied.
- **Gate** (javac Tree API after `analyze()`, symbol-resolved, so unicode escapes and `forName` are caught):
  - Permanent safety denylist: I/O outside the Archive's virtual folder, reflection, threads, `System.exit`, `System.getenv` and similar `System` calls, `native`, catching `Throwable` or `Error`.
  - Per-concept feature gates (e.g. `java.arraylist` unlocks at Market Town); the error names the unlocking objective.
  - Structure rules: `requiresMethod`, `requiresRecursion`, `requiresNestedLoop`, `forbidsSymbol`. `requiresRecursion` (widened 2026-12-13) passes when the named method is reachable from the roots and it, or a player method it reaches, lies on a cycle of player calls: direct recursion, mutual recursion and a wrapper around a recursive helper all pass, and a plain loop fails. It is static, so a self-call that never runs still counts until the run-time recursion check (U12's first slice, §2 "Recursion").
  - The v1 regex precheck becomes advisory only.
- **Hidden harness:**
  - 20–40 cases per objective from a server seed (`content:lint` enforces 20–40; the engine itself accepts 10–40, the R2 floor), each on a fresh loader with 250 ms and 200k steps. The first failing case is shown in plain words.
  - Grading observes only engine-owned state, return values and operation counters. **`watch()` is display-only** (at most 32 names per run, names cut to 40 characters and values to 120; §2).
- **Operation counting:** `Shelf.compare/swap` and `Ledger.probe` cost ticks and are the only way to read values (e.g. binary search ≤ ⌈log₂(n+1)⌉ probes). Each one that succeeds also records a replay frame; a refused call and `size()` record none, and the end frame carries the final shelf order (§5.5).
- **`BudgetStop extends Error`**, so `catch (Exception e)` cannot swallow the budget stop.

**Objective rules R1-R5**

| Rule | Requirement |
|---|---|
| R1 | The starter fails |
| R2 | Pass/fail comes only from ≥ 10 hidden cases |
| R3 | The concept is proven by structure facts or operation counts |
| R4 | The reference passes 50 seeds; every fake fails its expected check; variants pass |
| R5 | Failure messages name the category and show one counterexample |

**First full pass (user ruling 2026-12-08):**
- **Apply now:** R1, R2, R4 for the reference (50 seeds, twice each with identical verdicts) and for variants, R5, and any fake that exists.
- **Move to the deeper pass:** R3's structure facts, and R4's requirement of ≥ 2 fakes per objective. Today's exemplars keep theirs.
- `content:lint` switches by `CONTENT_PASS` (`scripts/content/lib.mjs`, "first" now, "deep" later).

### 5.4 Step debugger (IB B2.1.4)

- `mode: "debug"` compiles the player program with engine-inserted statement probes (source level, through the javac Tree API; no new dependency) and runs it like a normal run, so a 20,000-step trace costs about as much as a run (user ruling 2026-12-06, after spike S3 failed on speed). The UI labels traces "approximate": they advance statement by statement and cannot pause inside one expression.
- It records `{file, line, depth, method, changed locals, tick}`, capped at 20,000 steps / 10 s / 1.5 MB.
- The browser replays the recording: step-back, breakpoints, hover values and auto-built trace tables.
- **Test oracle:** the exact JDI recorder from spike S3 (`STEP_LINE`, filtered to player classes, compiled with `-g`; `spikes/s3-jdi/`). Every golden program's tracer trace must match its JDI trace. A short instrumentation spike proves this before M2's debugger work; if it cannot, debug runs fall back to exact JDI capped at about 4,000 steps.

### 5.5 Contract v2 (multi-file)

```
RunRequest  {v: 2, runId, mode: "run" | "debug" | "drill", objectiveId,
             wrapper: "strategy-body" | "none", files[≤ 12, ≤ 40 KB in total], save}
RunResponse {v: 2, runId, objectiveId, status, diagnostics[] (editor coordinates),
             run?, verdict? {passed, checks[{id, passed, message}], seed, codeHash,
             ops{compares, swaps, probes}, cases{passed, total}}, delta?, trace?, meta}
```

- **Diagnostics** are in editor coordinates: 1-based line and column of the text the player typed. `line` 0 with `file` null means no place: engine and request problems, and (since 2026-12-13) a Gate refusal about the whole program, which is something missing: a loop inside a loop (`requires-nested-loop`), a required method (`requires-method`) or a recursive method that is not declared at all (`requires-recursion`). Two compile errors have no place either: a missing entry point (`entry-point`: the run method, or a method the harness calls, is looked up by reflection, so no line holds the mistake) and a compiler crash (`compiler.crash`). A rule broken by code that is there keeps its place, such as a declared method that does not recurse. `runNote()` gives `file` and `codeLine` together, both null when there is no place.
- **Verdict** (M1 step 4; `cases` since step 5a):
  - `checks` are in the objective's declaration order. A failed check's `message` names the category and shows its first failing case (R5); a passed check's `message` is null. In an objective run the island replays the visible case, so the words follow it (coordinator ruling 2026-12-13): a failed check (`completes` included) that the visible case also fails shows the visible case ("Wrong result. For the value 10 ..."); any other shows the first failing hidden case and says so ("Wrong result on another hidden test. For the value 1 ..."). The visible case is judged for these words only; it never decides a pass.
  - `cases.total` counts every hidden case the harness made; `cases.passed` counts those on which every check passed. A case cut short by a time limit counts in `total` and never in `passed`.
  - The verdict never calls player-defined methods, and timing lives only in `meta`. The same seed and code give byte-identical verdict bytes.
- **A run passes only when `status` is `ok` and `verdict.passed` is true.** A `time_limit` envelope can carry a verdict whose finished cases all passed; it is still not a pass.
- **The harness seed derives from the `runId` the engine receives (SHA-256).** So the server mints that `runId` with a cryptographically random value for every run, and a client-chosen value never reaches the engine. Otherwise a player could replay known cases.
- **Replay** (M1 step 6): `run.start` is the field before the first frame, `{width, height, x, y, d, shelf, ledger}`; a free-plot run starts as `{12, 8, 0, 0, {}, null, null}`. Frames are drone frames (`move`, `plant`, `harvest`, `scan`), shelf frames (`compare`, `swap`, with indexes `i` and `j`), ledger frames (`probe`, with index `i`) and one `end` frame, which also carries `shelf`: the final order, or null. Replaying `start`, every stored frame and then the end frame gives the end state. A compare means sign(shelf[i] − shelf[j]) on the replayed shelf; a probe reads `start.ledger[i]`; the end frame's `t` equals `run.ticks` unless the run ended inside an action. Contract types: `lib/runner/contract.ts`.
- **Objective runs** (M1 step 6): a request whose `objectiveId` is registered compiles with that objective's Gate and features, then runs in one JVM the visible case (frames and output recorded, never graded) and the hidden cases (the verdict). The visible case is a typical case from a seed fixed per objective: case number `caseCount`, one past the hidden cases, so it is never a pinned edge case and the field is the same on every Run. An objective whose typical cases include ones where a correct program does nothing may draw its shown field by its own rule (`ObjectiveChecks.makeVisibleCase`, same stream and index), so the player watches Bossy act; ripeness-check (always a ripe crop on a dry tile) and field-grader (always a score of 80 or more) do, and their hidden cases keep the do-nothing ones (founder ruling 2026-12-13, "A field where Bossy acts"). A content test fails if any `Strategy.run` objective's reference leaves no action on its visible field. Under `wrapper: "none"` it makes the case's method call, so no `run()` is needed. The status is the visible case's when that is not `ok`, else the harness's, and the 6 s deadline covers both. `run.ticks` and `run.ops` (`{compares, swaps, probes}`, U1) are the visible case's own counts on its fixed seed, so one program counts the same on every Run; they are what a personal best compares. `verdict.ops` sums the hidden cases, whose seed changes every run; a free-plot run's `run.ops` is its own (zeros: the free plot has no shelf or ledger). `free-plot` runs on the free plot and needs `run(Drone, Farm)`; the run API refuses any other unregistered id (M1 step 8, "Release lock" in §5.2), though the engine itself still runs any unregistered id on the free plot.
- **Visible call** (M1 step 10, at the play lane's request): `run.call` is `{method, args, returned}` when the visible case calls one of the player's methods (21 of the 33 ported objectives today; content checks require a HARNESS requiresMethod rule for every such call), and null when the visible case calls `run` (strategy-body objectives) and on the free plot. `args` and `returned` are Java source literals: engine objects appear as `shelf`, `ledger`, `farm` or `drone`; a `long` ends in `L`; strings are Java string literals (`\n`, `\t`, `\r`, `\"` and `\\` as usual, any other control or non-ASCII character as `\uXXXX`); arrays are initializers such as `{3, 1, 2}`. `returned` is null when the method is void or did not return (it threw, or the run hit a limit), and the string `null` when it returned a null reference. It is player-made, so it is cut at 1,000 characters, never inside an escape, and marked with "…" (U+2026). `expected` (2026-12-13, for the results board of ruling "Method challenges on the island") is the one right return value as a literal of the same kind, written by the engine from the objective's checks (`ObjectiveChecks.expected`), or null when the checks name none: every method challenge that returns an array or nothing (both wait for the board's design) and any whose checks accept many answers, such as test-the-packer's test plans. 43 method challenges carry it: every plain-value one but test-the-packer. VisibleCallTests holds it equal to what each reference solution returns (for a double, within the checks' relative tolerance of 1e-6) and names the 43. Only the visible case appears; hidden cases never reach the envelope.
- **Step drills** (U2 stages 2 and 3, 2026-12-13): in drill mode `objectiveId` is a step id such as `B2.3.1/tweak` (`STEP_ID_PATTERN`, at most 128 characters; an objective id is refused) and `save` is null. The envelope carries `run`, the case 0 replay, run exactly as an objective's visible case; `runtime_error` comes with `run.runtimeError`, and a `time_limit` during the reference phase has no run and no verdict. The verdict has `completes` and one check, `matches-goal`. Its failing message is the first difference in words for a Tweak or Write ("Wrong result. For the 6 by 2 field your code left corn at (1, 0); the goal has wheat there."; differences are named in row-major order) and the step's authored symptom, whole, for a Fix. `runNote()` shows that message as the `checks-failed` line; its `locked` line still says "challenge" for a step (a wording gap for the play lane before steps ship).
- **Client** (M1 step 10): `lib/client/runController.ts` implements the contract's RunController: one run at a time, an abort drops a late reply, and outcomes never throw. It posts the submission through an injected transport (`RunTransport`, which the global fetch fits), reads the reply with `parseRunReply`, turns transport and HTTP failures into `infra_error`, and commits the change with `applyRun` through the client save store (`lib/client/saveStore.ts`) when the reply arrives. The done state's `reward` (2026-12-13) is what a committed pass paid, for the pass sheet: the XP it added (0 on a repeat pass that masters nothing), the levels it crossed and whether it was the first pass; null for every other reply. `lib/client/saveReadouts.ts` (2026-12-13) reads the snapshot for the screens: `topBar` (level, XP into the level, XP the level needs, coins) and `savedSubmission` (a challenge's latest saved code). An HTTP 429 the run API did not write (the firewall's rate limit) becomes `runner_busy`. The save store keeps one save per browser (schema 3 since U1, which also runs reconcile after every load, adoption and import): a stable snapshot for the screens (`save`, `oldSaveNotice`, `corrupt`, `conflict`, `writeFailed`), typed refusals instead of throws, and an `onError` reporter for every caught failure. Before each write it adopts another tab's newer save, and it never overwrites stored text it cannot read, such as a save from a newer schema. `lib/client/runNote.ts` (2026-12-13) turns any reply into what the clipboard shows: `{kind: "passed"}`, `{kind: "ran"}` (no verdict, such as the free plot) or `{kind: "not-yet", reason, line, file, codeLine}`. The 13 typed reasons are checks-failed, structure-check, compile-error, not-allowed, crash, out-of-moves, time-limit, memory-limit, locked, too-many-runs, runs-used-up, offline and server-error. `line` is the one plain line of the "Not yet" note (§2 "Not passed"), and a compile error carries its file and line for the code mark. A compile error's line is in plain words, never javac's raw text (which stays in the screen's printout): a table turns javac's common English messages into a sentence, such as "Line 4 is missing a ; at the end" or "Line 4 uses a String where an int is needed". It covers a missing `;` or other single token, an unknown name, mismatched types and lossy conversions, a missing return, an unclosed string, a missing `}` at the end and a variable used before it has a value. A missing entry point names the method the engine looked for, a compiler crash keeps the engine's sentence, and any other message keeps "Line N does not compile". The wording is a draft the user checks at the Home Farm milestone; the play lane mirrors the shape, so the shape and the reason names change only after telling play.
- Challenges graded on Bossy's actions send only the run() body (`wrapper: "strategy-body"`); method challenges send the whole Strategy file (`wrapper: "none"`), whose methods the harness calls with each case's arguments.
- OOP islands send one tab per file: names match `^[A-Z]\w{0,40}\.java$`, one top-level type each. Read-only starter files are replaced on the server with their canonical content.

### 5.6 Progress, economy, saves

**Save, schema 3** (U1, universe plan v2; the storage key stays `farmbots.save.v2`, and `schema` is the version). Field detail and caps: `lib/save/types.ts`, the source of truth.

```
{schema: 3, saveId, updatedAt, openedAt,
 progress{objectives{status: "open" | "passed", passes[at, codeHash, seed, assisted, credited],
                     failedRuns, lastRunHash, solutionUnlocked, assistNext},
          concepts{credits, failStreak, recapDue, mastered}, current},
 code{wrapper, files}, practice{attempts, correct, solved, lastAt}, settings,
 steps{records{done, solvedOnTry, xpPaid, answerShown, skipped: "test-out" | null}, current},
 xp{total, paid{"step:<id>" | "challenge:<id>" | "mastery:<code>": xp}},
 daily{goal: 30 | 60 | 100 | 200, day, xp, goalMet, reviewCards, farmRuns},
 streak{count, best, lastDay, freezes, freezePaidAt, restWeekday, restChangedDay,
        comeback{oldCount, offeredAt, xp, lastUsedDay}, moments},
 coins{count, lifetime, firstHarvest{crop: at}, harvested{crop: count}},
 bests{<objectiveId>: {ticks, compares, swaps, probes}},
 unlocks{ids, fieldLevel, islands},
 farm{tick, width, height, tiles[crop, plantedAt, growth, moisture], program},
 cosmetics{skins, equipped, decorations{item: copies}, setRewards, placed[...]},
 album{seen, sets, badges}, notices{shown, exportReminderAt}}
```

M1 step 9 built SaveV2 (schema 2) in `lib/save/` and `lib/game/progress.ts`. U1 (2026-12-13) replaces it with schema 3: the strict parser (`lib/save/schema.ts`, `parseKit.ts`), storage, export/import, and the reducers in `lib/game/` (progress, islands, unlocks, steps, xp, level, daily, streak, coins, cosmetics, album, notices, reconcile). The parser rejects unknown keys, keeps at most 200 passes per objective and checks the invariants: paid XP never exceeds the total, the best streak is at least the count, lifetime coins are at least the count, a step that paid XP is done, and farm tiles number width × height. `MIGRATIONS[2]` checks a schema 2 save with the old parser, carries `saveId`, `updatedAt`, `progress`, `code`, `practice` and `settings`, drops the empty `world`, `economy` and `research` slots, and starts every new group at its default (Home Farm open, daily goal 60, `openedAt` = `updatedAt`). Schema 2 export files import through the same migration.

**Reconcile** (`lib/game/reconcile.ts`): the client store runs it after every load, every adoption of another tab's write and every import. It opens the first island and every island whose gate is met, pays the challenge and mastery XP owed for passes already made, grants the unlocks those passes owe, and marks the lesson steps of passed gate concepts as skipped by test-out. Owed XP goes to `xp.total` and `xp.paid` only, never to today's XP or the streak. It is idempotent and returns the same object when nothing is owed, so the store writes nothing.

**Island chain** (`lib/game/islands.ts`, from the generated registry, never hand-kept): islands open in game order. Island k + 1 opens when the save has passed max(1, ⌈0.75 × gate count⌉) of island k's gate challenges (§2 "Island chain", "Gate challenge"); an island with no gate challenge yet cannot open the next, and opened islands never close. `applyRun` ignores a run on an island that is not open (`island-locked`).

**Rewards** (every number lives in `content/economy/params.ts`; fun and balance are the user's call at C1-C4): a gate challenge's first pass pays 60 XP and any other challenge's 20, a mastered concept 100, each once (keyed in `xp.paid`). Lesson steps pay by kind: watch 2, predict 5 / 2 / 1 by try, tweak 6, fill 8, fix 10, write 12, and a shown answer 1. A gate challenge's first pass grants its unlocks. A passing run records personal bests from `run.ticks` and `run.ops`, each metric on its own, lower is better. The day turns at 04:00 local time; the streak bar is 15 XP; a freeze is earned every 7 days (at most 2); the rest weekday changes at most every 14 days; a comeback restores the old streak count after 30 XP within 24 hours of the offer, at most once per 30 days; streak moments play at 3, 7, 30 and 100 days. Farm runs pay coins in full for the first 4 runs of a day, 25% for runs 5 to 10, then nothing; a crop's first harvest pays 25 coins once. Decoration slots: 12, plus 6 per open island, at most 60.

**Not built yet:** the export reminders at levels 10, 25 and 50 (only the 14-day one exists); writes to `unlocks.fieldLevel`, `farm` and the farm program (U5); prices (U9). `lastRunHash` hashes the submitted files, so the help flow can tell changed code from a re-run; credit uses the engine's `codeHash`.

**Credit rules**
- A pass earns credit only if it is unassisted and has a new `codeHash`.
- A concept is mastered at 3 credits across ≥ 2 objectives, so pressing Run 3 times earns nothing. A concept with a single objective instead needs credits from 3 different randomized variants of it (user ruling 2026-12-06).
- Concepts come from the registry, which fixes the v1 grid-totals stall (bug F3).
- Per-concept recap state (`failStreak`, `recapDue`) is part of the save. 3 failed runs in a row on a concept set `recapDue`, and the game offers that concept's lesson as a skippable recap; any pass resets `failStreak` (user ruling 2026-12-06).

**Help flow**
- A "failed run" compiles, fails a case, and changed the code since the previous run. Runs that crash or loop forever count too, and move only the help counters (user ruling 2026-12-12, §2 "Crash runs").
- After 5 failed runs the worked solution unlocks. Viewing it makes the next pass `assisted`; credit then needs a fresh variant on new seeds.

**World simulation** (the persistent farm, `farm` in the save, written from U5): the world advances only during runs. Moisture decays 1 per 10 ticks; `drone.water()` adds 40; the growth rate depends on the moisture band.

**Unlocks:** `unlocks.ids` holds what passed challenges paid for, namespaced (`feature:<id>` today; crops, machines and field sizes arrive with U6), `unlocks.fieldLevel` the field size and `unlocks.islands` the open islands. There is no research tree and no research node (§2 "Coins and power"); until 2026-12-13 the plan had nodes `{kind, cost, requires}` bought with crops.

**Export/import:** the file is `{format: "farmbots-save", schema, exportedAt, sha256, save}`, at most 2 MB. Import verifies the checksum, migrates older schemas, rejects newer ones, and requires a preview plus confirmation.

**Old v1 saves:** fresh start with a one-time notice; v1 keys are backed up for one release, then dropped. Editable browser saves are accepted (no server signing).

**Balancing**
- `npm run economy:sim` runs a reference-solution player and a novice model (2.5× the attempts, half the yield).
- Tests check: no cycles; every node affordable; the SL path needs nothing from HL; novice grind ≤ 10 min per node. (Written for the research tree; U9 rewrites these checks for coins and style.)
- **The user decides fun and balance at checkpoints C1 (end M2), C2 (end M3), C3 (M9) and C4 (after M15).** Parameters live in `content/economy/params.ts`.

### 5.7 Non-JVM runtimes (browser)

- **SQL (Archive Tower):** sql.js, lazy-loaded, with the wasm self-hosted and a pinned build. It runs in a Web Worker killed at 2 s, with STRICT tables and foreign keys on. Answers are checked by comparing result sets against a reference query on the visible database plus 3 seeded variants (defeats `SELECT 'Bob'`). Materialised views are simulated and labelled as such.
- **Logic gates (Signal Lighthouse):** a topological evaluator, verified by an exhaustive truth table (≤ 8 inputs), plus allowed gate types and a gate-count cap.

### 5.8 Content system (mastery depth)

- **`content/ib/syllabus.ts`:** 77 codes (44 SL+HL, 33 HL), each with subskills and ≥ 2 sources. Every objective, drill and lesson carries `IbTag {primary, secondary?, subskills}`. The file changes only through a reviewed PR.
- **Mastery depth per code:**
  - ≥ 1 objective meeting R1-R5;
  - 5 drill slots: predict, trace, find-bug, write-code, plus a fifth slot by category: flowchart / UML / SQL / gates / spec;
  - a lesson whose worked example runs;
  - an IB review whose content hash still matches.
- **Drill answer keys come from execution, never hand-tracing:**

  | Slot | Key source |
  |---|---|
  | predict, trace | Run on JDK 17 with `//@trace` markers instrumented |
  | find-bug | The buggy version fails, the fixed version passes, and the diff equals `bugLines` |
  | flowchart | A TypeScript interpreter and generated Java must agree |
  | SQL | Pinned sql.js |
  | gates / K-maps | Full truth tables plus brute-force minimality |

  Results are locked in `verify.lock.json`, and CI re-runs every key.
- **`content:gen`** (M1 step 5a): writes `ContentIndex.java` (the objective and feature registries) and `lib/content/catalog.generated.json`, byte-identical across runs. `engine:build` runs it first and `prebuild` runs it before `next build`; it needs no JDK.
- **`content:lint`:**
  - Objectives (M1 step 5a), in both passes:
    - 20–40 cases;
    - exactly 3 hints, whose blanks are 8 underscores each;
    - each fake's expected check exists;
    - every program compiles through its objective's Gate (a fake that expects a Gate code must raise it);
    - every `forbidsSymbol` resolves;
    - each `unlocks` id is a feature the AllowList knows, and no allowlisted member available with the objective's unlocked features returns a type that unlocks later.
    - An objective's unlocked features are derived from the `unlocks` of every earlier objective, in curriculum order, plus its own; spec.json holds only `unlocks`.
    - An optional `goal` (2026-12-13) is the one line the island screen's wooden sign shows, such as "Plant 3 rows of wheat, then harvest them.": one sentence on one line, starting with a capital letter and ending with a period, at most 48 characters (`MAX_GOAL_CHARS`; the play lane measured the sign on the production build: 49 to 55 characters fit at 1280 x 800, the tightest width, so 48 fits every window from 1024 px wide at the default text size). Lint checks only that; the imperative voice, no blame and reading grade 8 are checked by people. The catalog carries it, or `null` when a spec has none, and the screen then shows the briefing's first sentence. A goal line is a draft until the user has seen it on the sign; Home Farm's 25 were approved on 2026-12-13 (`docs/content/goal-lines.md`).
  - Objectives, deep pass only:
    - ≥ 2 fakes;
    - every check is the expected failure of the starter or of some fake;
    - specs with `requiresNestedLoop` ship `dead-branch` and `empty-inner-loop` fakes, and specs with `requiresRecursion` ship `dead-branch` and `never-recurses`. The static rule cannot reject a `dead-branch` recursion fake (a self-call that never runs); the run-time recursion check, U12's first slice, does (§2 "Recursion"). Until it lands, recursion specs ship only fakes the static rule rejects, such as a plain loop.
  - Drills and lessons (M2): programs ≤ 25 lines; 4 unique choices, with the correct position ≤ 40% per slot; only Java unlocked by that point; reading grade ≤ 8; duplicate detection.
  - Lesson steps (2026-12-13, docs/content/steps.md), all six kinds: the whole walk (every step a `concept.json` lists must exist); a title ≤ 30 characters, the goal (the step's instruction, in the challenge signs' voice: no "I", numbers as digits, checked by people) ≤ 40 words, each hint ≤ 40 words; Tweak tokens one plain Java token (no leading zero, no type suffix); every step fake names how it must fail (`fails`: matches-goal, compile, too-long or gate). Watch/Predict/Fill: programs ≤ 25 lines and IB-style; Predict has 4 distinct choices, exactly 3 with a slip, the right position ≤ 40% across an island; Fill has 2-3 blanks of 8 underscores, 1-6 accepted forms and at most 4 wrong ones with reasons; feedback lines ≤ 25 words. Their answer keys come from `step-keys.lock.json`; lint reports stale, orphan and missing keys (`BROWSER_KEYS_REQUIRED`, on since 2026-12-14).
- **`content:verify`** (M1 step 5a; replaces `engine:verify` for ported objectives):
  - R1: the starter fails on all 50 seeds.
  - R4: the reference passes 50 seeds, each run twice in one JVM with byte-identical verdicts; every fake that exists fails its named check and every variant passes, on all 50 seeds.
  - Timing: the reference's cases take ≤ 1 s for each seed on the dev Mac (the slowest seed is gated). Cases run with a 2 s wall-time safety net instead of production's 250 ms, so load on the shared Mac cannot flip a verdict; the reference timing rule judges speed.
  - Checks that count engine calls declare those API methods in `sampledApis()`; every call of a declared method is sampled.
  - Determinism across JVMs: a second JVM, in another locale and time zone, re-runs every program on 3 seeds and must give byte-identical verdicts.
  - Server-run lesson steps (Tweak, Fix, Write; U2 stage 3, 2026-12-13): lint compiles every step program through the step Gate; verify runs each on 50 seeds as a drill would. The reference passes every seed twice with byte-identical verdicts, each within 1 s; the given program fails (a Tweak or Write on the visible case too); variants pass; each fake fails exactly as its `fails` says (`matches-goal`: every case finished and the end state differs; `compile`, `gate`, `too-long`: refused by that rule before any run); verdicts match across 2 JVMs. A Fix's given program is checked only to fail on every seed, since its authored symptom hides which case failed.
  - Browser-checked lesson steps (Watch, Predict, Fill; U3 and U4 engine half, 2026-12-13): a third JVM (the content tool's keys mode) runs each step's programs once on its field, a Fill's with every form filled in, and `content:verify` writes the answer keys to `content/islands/<island>/step-keys.lock.json` (docs/content/steps.md "Answer keys"). Each key holds the run to replay and the editor line of each frame; a Predict's adds the right choice or tile. A program that does not run to its end, a Watch with no action, a Predict answer that no slip-free choice claims, and a Fill form that does not behave as listed are problems, and such a step gets no key.
  - `--objective <id>` and `--island <id>` filters (`--objective` also selects the steps of the concepts whose gate challenge it is). A whole-repo run takes ≤ 5 min on the dev Mac.
- **Style:** [docs/content/STYLE.md](docs/content/STYLE.md) sets IB-style Java 17 (no `var`, records, lambdas, streams or the newer syntax it lists) and IB command terms.
- **Story:** each story line is ≤ 2 lines of ≤ 140 characters in Bossy's voice and never names the technique.
- **Agent pipeline per island** (role prompts in [docs/agents/](docs/agents/)):

  | Role | Job |
  |---|---|
  | [Lead](docs/agents/lead.md) | Breaks the codes into subskills |
  | [Authors](docs/agents/author.md) | One per code |
  | [Blind solver](docs/agents/blind-solver.md) | Gets only the player-facing export and must solve 100%, with a median ≤ 6 runs |
  | [Cheater](docs/agents/cheater.md) | Tries hard-coding, library calls, static state, seed probing, reflection and `System.exit`. Zero exploits allowed; every attempt becomes a new fake |
  | [IB reviewer](docs/agents/ib-reviewer.md) + [style reviewer](docs/agents/style-reviewer.md) | Write hash-stamped review records |
  | Lead | Re-runs everything, deploys a preview, and asks the user |

  **Agent output never counts as user approval.** Fan-out runs through Workflow orchestration, within the session's size guideline unless the user raises it.
- **Three worked exemplars set the bar for authors:**
  - Market `three-peeks`: binary search on a counted `PriceBoard`, peeks ≤ ⌈log₂(n+1)⌉, 4 fakes.
  - Workshop HL `machine-family`: inheritance and override through `Machine[]`, no `instanceof` dispatch.
  - Harbor HL `crate-ledger`: a BST with all removal cases and visit bound ≤ height + 1.
- **Non-coding codes still get runnable objectives:** B1.1.1: the learner writes test cases that must catch hidden buggy versions; A3.2: table designs graded on random rows; A1.2: circuits checked against every input; A4: Java implementations compared against reference numbers.

---

## 6. Visual and UI spec

### 6.1 Blocky golden hour

**Settled 2026-12-13** (§2 row "Screen look"): blocky, from the approved look sample (look-samples commit 6362a5d), with the Foreman's kit screen. Still in force from 2026-12-12: the 9 islands float in the sky above the clouds; the world is alive, with a cinematic camera, big reactions to the player's code, and a changing sky and weather; the bar is the best professional real-time 3D web work. The Foreman's kit and the Fredoka lettering are the look of the whole game; warm-dark and Fraunces are retired, and Title, World Map and Settings, not yet converted, stay private until they are, each conversion with a founder look check. The text below describes the approved look.

Blocks, built in code: the founder-approved look sample (look-samples commit 6362a5d), ported as written under `components/world/blocky/` with type declarations. The island opens at golden hour. On the island screen, the Sky plate:
- picks golden hour, day, dusk or night;
- switches the day cycle on or off (golden → dusk → night → day over 120 s);
- sets the weather to clear or rain.

At night the lanterns light up and fireflies and stars come out.

| Colour source | Where |
|---|---|
| Blocks (island, buildings, crops, Bossy) | `PALETTE` in `components/world/blocky/grid.mjs` |
| Sky, sun, fog and lights for each preset | `PRESETS` in `components/world/blocky/shared/timeofday.mjs` |
| Screens | the Foreman's kit, §6.4 (exact values from `kit.css`) |
| Screens not yet converted (private until converted) | `lib/design/tokens.json` (warm-dark, retired) |

**Fonts:**
- The whole game (the Foreman's kit): Fredoka 500 / 600 / 700 (display; founder: "A · Fredoka"), Instrument Sans 400 and 600 (UI), JetBrains Mono 400 and 600 (code).
- Fraunces is retired. Screens not yet converted keep it privately until they are converted (UI sizes 16 / 14 / 13 / 12 px, code 13–14 px).

All fonts load through next/font, which self-hosts them; the sample's Google Fonts link is not used. Monaco must use next/font's hashed family name.

| Scene layer | Spec |
|---|---|
| Output | sRGB. The renderer applies no tone mapping; AgX runs once inside the post stack (postprocessing's `ToneMappingEffect`) |
| Sun | Directional key light at 3.0, coloured and aimed by the sky preset. 2048 shadow map, orthographic ±36 m, near 20, far 260, bias −0.0004, normal bias 0.035. The shadow map refreshes on a cadence that keeps every frame inside the triangle budget (§6.3; engineering decision, coordinator, 2026-12-13) |
| Fill | Hemisphere light, set by the sky preset. No HDRI |
| Sky | Code-built gradient dome, a square sun and moon, stars at night, and chunky separate block clouds: three depths under the island, plus tall ones on the horizon (founder: "Chunky separate clouds"). `Fog(#fff, 150, 620)`, coloured and ranged by the preset |
| Post | HalfFloat composer: Bloom (threshold 1.0, smoothing 0.25, intensity 0.9, radius 0.74, 7 mip levels) → AgX → hue/saturation 0.34, easing to 0.10 at night → brightness/contrast 0.02 / 0.16 → vignette 0.3 / 0.46 → noise 0.05 → FXAA. No N8AO, no tilt-shift (engineering decision, coordinator, 2026-12-13: FXAA; the proof pictures show it side by side with the sample, and if the edges visibly differ the founder decides) |
| Water | Block pond and waterfall with mist, and a turning water wheel (`life.mjs`) |
| Wind | Crops, flowers, grass and reeds are instanced block bits that bend in the wind, as in the sample (`bits.mjs`) |
| Moving details | Windmill sails, water wheel, waterfall mist, chimney smoke, petals, birds, hens, lantern glows, fireflies, sun motes, rain and a rainbow (`life.mjs`). Under reduced motion they hold still, and rendering stops when nothing changes |

### 6.2 Quality tiers

The start tier comes from memory, cores and GPU string, plus a 3 s probe. PerformanceMonitor then moves one tier at a time, at least 10 s apart, and locks after 3 flips. Settings can override. The High tier is gated at p95 ≤ 12 ms per frame on the M2 dev machine; Lite and Medium are tested by emulation only.

| | Lite | Medium | High |
|---|---|---|---|
| Pixel-ratio cap | 1.0 | 1.5 | 1.75 |
| Render-scale floor (−0.25 after 2 s of frames over 20 ms, only while the governor targets 60 fps) | 1.0 | 1.25 | 1.25 |
| AO | baked block AO (the mesher) | same | same |
| Shadows | 1024, refreshed every 4th rendered frame | 2048, every 2nd | 2048, every 2nd |
| Bloom mip levels | 5 | 7 | 7 |
| AA | none | FXAA | FXAA |

The tier figures are an engineering decision (coordinator, 2026-12-13) on play's measured port plan: the sample measured MSAA ×4 at about 10 ms a frame and DPR 2.0 at about twice the GPU time. N8AO and tilt-shift are not in the approved look. The shadow cadence is final once the world lane measures it in the port.

### 6.3 Rendering stack, loading and budgets

- **Stack (versions checked by the planner):**
  - WebGL2 via React Three Fiber 9.8. The canvas hosts the block world as plain three.js modules, ported as written under `components/world/blocky/` (`.mjs` with `.d.mts` declarations). The 400-line file and 50-line function limits are waived for that folder only (engineering decision, coordinator, 2026-12-13).
  - postprocessing 6.39, used directly.
  - **three pinned to 0.187.0** (postprocessing's peer range ends below 0.188; user ruling 2026-12-07: kept although the v1 pixel check failed, see `proof/M2/baseline/README.md`).
  - Next patched to 15.5.29. React and react-dom pinned inside R3F 9.8's peer range (≥ 19, < 19.4).
  - No WebGPU yet. The ported modules keep their shader code where they have it; new shaders go in `components/world/shaders/`.
- **How the world is built** (engineering decision, coordinator, 2026-12-13, on play's port plan):
  - the island's blocks build in a Web Worker;
  - each challenge plot is its own field piece;
  - a built world is cached per island and freed exactly once.
- After the port, drei and @react-three/postprocessing are unused. They are deletion candidates; the founder decides.
- **Render loop:** `frameloop="demand"` with a **RenderGovernor**: 60 fps during purposeful motion, 30 fps when ambient, **0 when the tab is hidden, the canvas is off-screen, the context is lost, or reduced motion is on and nothing is changing**.
- **Loading:** `/` server-renders an AVIF poster (the LCP element) plus Motion's LazyMotion (about 5 KB). The 3D chunk (about 300–350 KB gz) loads through `next/dynamic` once the browser is idle after LCP. Monaco loads only on island routes, and there only "When you reach for the code (rec)" (user ruling 2026-12-13): the island page opens with the code as highlighted text, and Monaco (about 1,130 KB gzipped, measured) downloads when the pointer first moves onto the clipboard, or when it takes keyboard focus, the keyboard equivalent. Monaco has its own limit of 1,200 KB gzipped; the 400 KB later-load limit (§2 "Script limits") covers everything else.
- **Budgets:**
  - first-load JS ≤ 150 KB gz on `/title` and ≤ 300 KB gz on every other route (`scripts/budget.mjs` fails CI);
  - everything loaded after first load ≤ 400 KB gz on any page (founder 2026-12-13, "Two limits (rec)"); the code editor has its own limit of 1,200 KB gzipped, loaded when the player first reaches for the code (founder 2026-12-13, "When you reach for the code (rec)", §6.3 "Loading");
  - CSS ≤ 35 KB gz;
  - at High, ≤ 250k triangles and ≤ 150 draw calls per frame, counting the shadow pass on frames where it refreshes;
  - LCP < 2.5 s, INP < 200 ms, CLS < 0.1, TBT < 200 ms.
- **Fallbacks:** playable with WebGL off (SVG fallback board); WebGL context-loss recovery.

### 6.4 UI (Tailwind v4; the Foreman's kit)

**Warm-dark tokens, retired 2026-12-13.** Only the screens not yet converted use them, privately, until each is converted with a founder look check. The kit's colours and contrast figures are in §2 row "Panels" and `kit.css`.

| Token | Hex |
|---|---|
| bg / surface / surface-2 / surface-3 | `#17130F` / `#211B16` / `#2B231C` / `#362C23` |
| ink / ink-dim / muted | `#F7EFE2` / `#D9CCB8` / `#AE9F8B` |
| accent / accent-ink | `#E0653C` / `#1A0F0A` |
| ok / err (fills) | `#6CC56A` / `#E5484D` |
| ok-text / err-text / focus | `#86D883` / `#FF8A8C` / `#FFD27A` |

| Contrast pair (WCAG 2.x) | Ratio |
|---|---|
| ink on surface | 14.9:1 |
| muted on surface | 6.6:1 |
| accent on surface | 4.94:1 |
| accent-ink on accent | 5.46:1 |
| err-text on surface | 7.51:1 |
| ink `#F7EFE2` on accent (rejected for buttons) | 3.02:1 |

- **Spacing, radii, shadows:** 4-pt spacing scale; radii 6 / 10 / 14 / 20 / 999 px; three warm shadows; `--color-*: initial` removes Tailwind's stock palette.
- **Tailwind migration:** the old CSS becomes `legacy.css` and is deleted component by component, only after screenshot baselines exist. Tests: token contrast, no undefined CSS variables, CSS ≤ 35 KB gz. Toolbar emoji glyphs are replaced with SVG icons.
- **Island screen (the Foreman's kit; replaces the docked cockpit):**
  - The world fills the window, and the kit's pieces sit over it. Positions and sizes are exactly as `kit.css` and `ui.css` at look-samples commit 6362a5d.
  - The pieces: the island sign on ropes; the paper objective ticket with its hint note; the level, coins and crops signs; the sky and sound plates; the code clipboard that folds; the painted plank Run button with its running state and phase tag; the stamped work-sheet results card with "Run again"; the paper help label; Tour and Reset view.
  - Under 1280 px the objective ticket hangs under the island sign.
  - The camera's field fit keeps the run's plot clear of the pieces.
  - The objective is the paper ticket and its hint note. Learn, Codex, the Inspector (watches, pinned tiles, the Field table with `role=grid`) each get a kit-styled place in their own milestone, and each placement is a founder look check.
  - Code: the clipboard holds Monaco. M2 has one file; file tabs come with the first objective that needs several files. Run with the plank, Mod+Enter, or Enter on the focused plank. Stop, Step, Step back, the 0.5–8× speed, Console and Trace get kit-styled places with the step debugger (founder: "In the launch (rec)"), and each placement is a founder look check. The place for program output and error text is designed together with the not-passed note (§2 row "Not passed": a red "Not yet" tag on the clipboard with one plain line, and a compile error also marks its line), not in a later milestone.
- **Focus mode:**
  - `Mod+Shift+F` (also inside Monaco) folds the code clipboard to its tab, like C or the tab itself.
  - On Run the clipboard folds to its tab by itself while the run or the results card is up, and comes back afterwards; a fold or open by the player (C, Mod+Shift+F or the tab) sticks (user ruling 2026-12-13, "As approved: folds on Run (rec)"; the approved sample's `syncAutoFold` in `shared/ui.js`, look-samples 6362a5d). The camera frames the run's plot inside the kit's insets.
  - The focus HUD's parts (a 3-line code peek, watches, playback controls, Bossy's line) get kit-styled places with the step debugger and the Watch steps. Each placement is a founder look check.
- **Screen keys:**
  - Escape closes the open popover, then the results;
  - H toggles the hint;
  - M mutes;
  - C folds the clipboard;
  - Mod+Enter runs.

  None of them fire while the player is typing, except Mod+Enter; Mod+Shift+F also folds the clipboard.
- **Self-hosted Monaco:** `scripts/copy-monaco.mjs` copies the editor into `public/monaco/vs`; `loader.config({paths: {vs: '/monaco/vs'}})`, so there are zero third-party requests. One model per file. ARIA tabs with arrow keys. Read-only files supported. Autocomplete provider for `drone.*`, `farm.*`, island APIs and unlocked Java, with hover docs linking to the codex.
- **Debugger UI:** replays the debug-run recording (§5.4) and shows the "approximate" label. Gutter breakpoints pause playback; step-back is free; a virtualized trace table seeks to a frame on click.

| Width | Layout |
|---|---|
| ≥ 1280 px | The island screen as in the approved sample |
| 1024–1279 px | The objective ticket hangs under the island sign |
| < 1024 px | No game layout: a short notice asks for a laptop or desktop window at least 1024 px wide (§2, 2026-12-07) |

Until 2026-12-13 (the docked cockpit): the full cockpit at ≥ 1440 px, and the left column became a drawer at 1024–1439 px.

**Screens**
- **Title:** the poster first, then the live flyover; Bossy lands and says a line. Title text "Farm Bots: Archipelago".
- **World Map:** islands as real DOM buttons with lock state and IB progress rings.
- **Results:** hidden tests x/y, ticks against budget, operations, mastery change, personal best, then a GSAP unlock reveal. Only on a pass (the stamped sheet); a run that does not pass shows the clipboard's "Not yet" note instead (§2 row "Not passed").
- **Growth tree (skill map):** it replaces the research tree (§2 "Coins and power"), and the research screen's plan carries over: SVG connectors over nested lists, so it stays keyboard and screen-reader friendly.
- **Settings:** audio buses, quality tier, pixel-ratio cap, FPS readout, motion (System / Reduce / Full), text size 100–150%, colour-blind crop markers, captions, single-key shortcuts on or off (on by default, §2 "Single-key shortcuts"), save export/import, replay onboarding. Time of day, the day cycle and weather live on the island screen's Sky plate.
- **Codex:** API and Java reference.
- **Onboarding:** an about-3-minute Bossy-guided first run.

**Accessibility (WCAG 2.2 AA)**
- 2 px `#FFD27A` focus ring with a dark halo; focus never hidden (2.4.11).
- Targets ≥ 32 px, 44 px on touch (2.5.8); a keyboard alternative for every drag (2.5.7).
- The canvas gets a label, a run-end live summary, and the Field table as its text alternative.
- Focus-trapped dialogs, a skip link, 200% text resize.

**Motion:** Motion for UI; GSAP only in `components/cinematics/` (guard test `tests/qa/gsap-boundary.test.ts`; user ruling 2026-12-07); frame-rate-independent damping for 3D. `useMotionPolicy()` combines the OS setting with the in-game override. Every animation documents its reduced-motion version.

**Audio juice pass**
- Buses, with music ducked 6 dB under cinematics and Bossy's lines.
- SFX pitch ±5%, panned by the tile's screen position, capped at 12/s and merged at high speed.
- New cues: rotor hum, soft empty-harvest thud, bump, crop plucks, results tally.
- Music preference is read back on load; 2 s crossfades; a "tap to resume" chip when autoplay is blocked. The 21 tracks are re-encoded to about 112 kbps AAC.

### 6.5 Bossy

| Item | Spec |
|---|---|
| Character | Confident-foreman panda. **Foreman kit:** hard hat, work vest, clipboard, plus the drone-pack that `drone.*` controls |
| Build | Built in code from boxes: `blocky/buildings/bossy-model.mjs` (data, in metres) and `blocky/bossy.mjs` (meshes and motion). The founder approved big-head Bossy in the look sample on 2026-12-13 ("Approved, build it in (rec)"). The GLB is archived, not deleted |
| Budget | Counted inside the frame budget (§6.3); the world lane reports his triangle count in the port |
| Moving parts | Groups, no bones:<br>- body (legs, belly, vest, tail, pack, rotor frame);<br>- head (skull, face, ears, hard hat);<br>- armL (holds the clipboard) and armR;<br>- 4 rotors spinning about y |
| Colours | Ivory and brown-black fur, a sun-yellow hard hat with the ears through it, an orange work vest, the clipboard and the drone-pack. One named colour table; the 16 skins are data in it, never geometry edits |
| Drone-pack | Four rotors spin in code (`bossy.mjs`) |

**Events Bossy reacts to** (planned as 17 clips for the Blender model; the code-built Bossy plays them as code-driven motions in `blocky/bossy.mjs`, play lane, and the bone and morph figures below are the Blender model's)

| Trigger | Clip |
|---|---|
| No input for 12–25 s | Idle plus 3 tricks |
| `move` | Hover / Fly (blended by speed) |
| Run start / end, island travel | TakeOff / Land |
| `plant` | Plant |
| `harvest` with a crop / returning NONE | Harvest / HarvestEmpty |
| `inspect` | Scan |
| Illegal move | Bump |
| Budget used up | Tired |
| Fail or compile error | Sulk |
| Pass | Celebrate |
| Click | Petted |

- **State machine** (`components/world/bossy/machine.ts`, pure TypeScript, unit-tested): priority is cinematic > result/error > frame action > pet > idle. One-shot clips are time-scaled to fit the frame (0.75–3×); at ≥ 8× playback they become a quick additive dip.
- **Look-at:** head yaw ±70°, pitch −30° to +35°, split 40% neck / 60% head; eyes ±25° / ±15°. Eye darts are off under reduced motion. Smoothing is frame-rate independent.
- **Reactions:** petting plays Petted with a Happy face and a short line; 5 clicks within 3 s gives Sulk ("I'm working here."). Lines are event-keyed, at most one per 8 s, and mirrored to a screen-reader live region.
- **Voice:** synthesized gibberish blips (Web Audio) when Bossy reacts to runs, unlocks and pets (user ruling 2026-12-06, "Gibberish voice blips (rec)"): pitch rises on success, grumbles on error. Mutable. They follow the sound setting only, never reduced motion, and a pet is the player petting him with the cursor (coordinator reading, 2026-12-13).

### 6.6 World

**Home Farm** (1 unit = 1 m)
- An 18×16 m plateau holds a **12×8 field socket** (the largest catalog field is 10×6, so the old 10-wide wrap bug is impossible).
- **Tile (0,0) sits at Bossy's charging pad by the barn**, marked with a brass "0,0" stake and index rulers along the edges.
- Scenery: pond and waterfall to the east, windmill on a north-east rise, orchard and fence to the south, a sculpted rock keel with hanging roots underneath, and locked islets in the cloud sea.
- The default camera looks north, so x runs right and y runs down, like a printed 2D array. FOV 30°.

**Crops and tiles**
- `lib/sim/farmModel`: typed arrays seeded from the save, updated frame by frame, with a snapshot every 64 frames for seeking. Grow ticks are generated from the engine catalog, replacing the two duplicate v1 tables.
- Crops, flowers, grass and reeds are instanced block bits (`bits.mjs`). Each challenge plot is its own field piece: a block chunk tilled from the north-west corner inside the sample's fence, with the rest of the fenced area grass (the coordinator's default until the founder has seen pictures). M2 plots go up to 12 × 8.
- Real state: empty tiles are tilled soil. Harvested tiles show stubble, then soil, and stay empty until replanted. Moisture darkens the soil. A test checks every catalog objective fits the socket.
- Puzzle-crop render contracts `{kind, value, regionId}`: melons scale with value and carry a number tag (M3); gourd regions merge into larger prefabs with vine connectors, and hover highlights the whole region (M10); flowers are built from N petals with a "best so far" flag (M2); companion pairs get connecting arcs (M12).

**Cursor and camera**
- Picking: the field is one invisible plane, so the hovered tile is computed directly (empty tiles work, and nothing raycasts against 864 instances). Bossy and the pond have simple proxy shapes.
- Hover: accent outline, 2 cm tile lift, and a DOM tooltip showing `farm.tileAt(3, 2)`, crop, growth % and moisture.
- Pinning: click pins up to 3 tiles to the Inspector as `Tile t = farm.tileAt(3, 2);` with live `crop()`, `ripe()`, `moisture()` and a copy button.
- Living world: crops bend away from the cursor within 1.2 tiles; 12 sparrows scatter within 2 m; clicking the pond ripples it. Under reduced motion: no bending or scattering, and a ripple becomes a brief highlight. Status: not in the first port slice; built after it; each feature with a founder look check. A pet is the player petting Bossy with the cursor, and his blips follow the sound setting only, never reduced motion (coordinator reading, 2026-12-13, of the 2026-12-06 sounds answer, §6.5 "Voice").
- Camera: the sample's rig (`blocky/shared/camera.mjs`). Founder 2026-12-13: "The approved sample's camera (rec)"; it replaces the 2026-12-07 range of 25° to 65° and the 12–42 m distance.
  - Mouse: drag, zoom, double-click to fly.
  - Tour (with the underside stop) and Reset view.
  - Free tilt, elevation −20° to 80° (the underside can be seen); distance 18–140 m.
  - The default and Reset view is the whole-island view of the approved pictures.
  - During a run the camera frames the run's plot inside the kit's insets. The sample's field pose: 50° elevation, the field filling 78% of the free width and 70% of the height.
  - Keys on the focused scene region: F focuses Bossy, Home or R resets, Q/E rotate 45°, +/− zoom, arrows move a tile cursor, Enter pins.
  - Transitions are instant under reduced motion. No click-to-plant.

**Archipelago**
- `components/world/islands/registry.ts` holds per island: model, map proxy, landing point, approach path, music cue and unlock rule.
- The World Map draws one light `archipelago_proxies.glb`.
- Islands stream on visit (meshopt; no Draco, whose loader uses Google's CDN) and prefetch after a 300 ms hover on the pin. At most 2 detailed islands are in memory; Home Farm stays loaded.
- **Fly-to:** a GSAP timeline (take off, cruise above the clouds, circle until the island has loaded and compiled, land). Skippable; becomes a cloud-wipe cut under reduced motion.
- Each island gets its own Blender-scripted asset kit and biome, a fly-to transition, its own ambient sound bed and its mechanics (e.g. Harbor crates and conveyor, Workshop machines from UML blueprints). **The user approves concept turntables/renders before integration.**

### 6.7 Assets and the Blender pipeline

**M2 asset list** (frame budget at High: ≤ 250k triangles and ≤ 150 draw calls, counting the shadow pass)

| Asset | Contents | Triangles | Textures | File size |
|---|---|---|---|---|
| Home Farm in blocks | Island, buildings, crops, Bossy, birds, hens, clouds and sky: built in code (`components/world/blocky/`) | measured in the port | none | no file |
| `archipelago_proxies` | 9 islands + islets | ≤ 30k | 512² | ≤ 0.5 MB |
| Renders | Title poster (AVIF 1920/960), 5 Bossy portraits | – | – | ≤ 220 KB |

**Pipeline** (Blender at `/Applications/Blender.app`; M0 fact: version 5.1.2). **The scripts are the source of truth.**
- **Build:** `npm run art:build -- <asset>` runs `blender -b --factory-startup --python-exit-code 1 -P art/blender/build.py -- --asset <asset>`. Animation scripts use Blender 5.1's slotted actions, because `Action.fcurves` no longer exists.
- **Optimise:** `scripts/assets/optimize.mjs` runs gltf-transform (dedup, prune, weld, resample, meshopt, WebP via sharp). Output is `public/assets/models/<asset>.<hash8>.glb` with immutable caching, plus `lib/assets/manifest.generated.json`.
- **Export:** GLB with modifiers applied, deform bones only, `export_animation_mode='ACTIONS'`, morphs, extras and custom attributes (`_SWAY`, `_SHORE`); no cameras or lights.
- **Names:** node prefixes `GEO_` / `RIG_` / `SOCK_` / `COL_` / `LOD1_` / `FX_`; bones `DEF-*`; clips `Bossy_<Verb>`; materials `M_*`.
- **"In sync" test** (`tests/assets-contract.test.ts`): (1) every clip, morph, bone and socket name the code imports from `lib/assets/contracts.ts` exists in the GLB; (2) the file's sha256 matches the manifest; (3) the recomputed `sourceHash` of scripts + palette matches, so editing a script without rebuilding fails; (4) budgets are respected; (5) only meshopt + WebP are used, with no external URIs; (6) the shipped Bossy `sourceHash` has an entry in `art/review/approvals.json`.
- **Approval gates:** `fb_render.py` renders an 8-angle turntable plus expression and pose sheets. `/dev/asset-viewer` captures the same asset under game lighting, and both go side by side in `art/review/` for the user.
- **The MCP bridge is for inspection only** (`get_scene_info` for topology and weights, `look`). Any tuning found there is copied back into the scripts. M0 fact: the MCP for Blender add-on is updated (protocol 18); the user clicks "Start MCP Server" in Blender when live inspection is needed.

---

## 7. Branch and deploy model

| Item | Rule or fact |
|---|---|
| GitHub | `https://github.com/BosssyPanda/Farm-Bots`, public. Push over HTTPS via the `gh` credential helper (account BosssyPanda). Non-interactive SSH is denied, although a key is registered |
| `main` | M0 fact: 235e2e6, the Farm Bots app production serves today (the plan's "`main` = old trading game" was true only for a stale local `main`). The live deploy is a Vercel CLI deploy of 2026-06-22 from a working tree at 235e2e6 with uncommitted changes; its runner, `/api/run` and drills files match 235e2e6 byte for byte, and no environment variables are set. **Never push `main`** except to fast-forward it to an approved tag on the user's production go-ahead |
| `develop` | The integration branch |
| Milestone branches | `m1-foundation`, `m2-home-farm`, … PRs merge into `develop` one at a time, with merge commits: update from `develop` by merge, regenerate, layer-1 suite. A pushed branch is never rebased (user ruling 2026-12-07). Lane branches (`m2-backend`, `claude/m2-art-efa1a3` and play's) merge into `m2-home-farm` the same way, through the coordinating session |
| Tags | `market-mayhem-final` → 8a39775 (the old trading game, never lost); `phase0-baseline` → 6dc1e65 (pre-overhaul baseline); `mN-done` when an island milestone is approved |
| Previews | Every push builds an automatic Vercel preview. M0 fact: Deployment Protection is on (Vercel Authentication, Standard Protection, `all_except_custom_domains`): previews and generated deployment URLs need a Vercel login; reach them with `vercel curl <path> --deployment <url>` |
| Production | **Only on the user's explicit go-ahead.** Fast-forward `main` to the approved tag; Vercel then deploys production from `main`. Planned asks (user ruling 2026-12-12, §2 "Go-live"): the live link keeps the old game until Home Farm has its real look and its lessons work on a preview the user has checked; then each island goes live as its real look is finished, each switch on the user's go-ahead |
| Vercel project | M0 fact: `farm-bots` (`prj_VWWClxuFFxNJYLR9d7ehUnfDyKFZ`), team `dtang1934-9203s-projects` (`team_fhWrbtDRYDfy6ezJHaUPki1f`), Hobby plan, Node 24.x, production branch `main`, config in `vercel.ts` |
| Domains | Production `marketmayhem-indol.vercel.app` is public and keeps working. A free `farm-bots-*.vercel.app` alias is added at the production ship |

---

## 8. Milestones

**Breadth-first since 2026-12-08 (user ruling, §2): the first full pass comes before any deeper island work.**
- **First full pass:**
  - The world map with all 9 islands. An island appears in the game only with its real look, built through the island build order (§2); until then it shows as locked "coming soon", its lessons and challenges included (user ruling 2026-12-12, §2 "Locked islands"). Plain stand-in scenes may exist privately to test an island's mechanics; they are never shown to the user or to players.
  - Every in-scope IB concept gets its lesson (4 to 6 steps plus a reference card, §2 "Lessons") and its gate challenge checked by hidden random tests. Front end and concepts are built at the same time, across the lanes.
  - Since 2026-12-13 (§2 "Universe plan v2") the first full pass also carries everything the launch needs: the island chain and test-out, XP, levels, the daily goal, the streak and Daily Review, coins and the persistent farm with farm runs, all 10 crops and 14 machines, skins, decorations and the album, personal bests, and the step debugger. Backend items U1 to U12 build it.
  - Kept: tactile clicks, the design tokens, keyboard, contrast and reduced-motion support, basic performance, and the IB correctness review.
  - Done when 77 of 77 concepts have a lesson and a challenge checked by hidden random tests, every island with a finished real look is playable, the proof pack passes at desktop widths (Playwright at 1024, 1440 and 1920 px, axe WCAG 2.2 AA, Lighthouse CI budgets and web-vitals; user ruling 2026-12-12, §9), and the user has checked the preview.
- **Deeper pass:** the 5 drills per concept, worked solutions, anti-shortcut guards (fakes, structure rules, the cheater gate), detailed Blender art, Bossy V2/V3, and the juice and audio pass. The island milestones below describe the full depth; the deeper pass works through them.
- **Go live (§2 "Launch scope", 2026-12-13):** one launch, after the first full pass, with all 9 islands and all 77 concepts; the live link keeps the old game until then. M1 step 12's production ask moves there, and the switch needs the user's explicit go-ahead. (The 2026-12-12 plan, Home Farm first and then one island at a time, is superseded.)
- **Backend order in the first pass:**
  1. M1 step 5: port the 33 v1 objectives with hidden tests.
  2. Steps 6 (contract and runner selection), 9 (saves) and 10 (client wiring).
  3. Step 7 (sandbox runner), so previews run Java.
  4. Step 8 (route hardening), any time before go-live.
  5. Then the universe plan's items, in this order: U1 (save schema 3, bests via `run.ops`), U2, U3 and U4 (step runs, browser step keys, Watch lines), U6 then U5 (unlocks, the persistent farm), U7 and U9 (skill map data, economy parameters), then balance checkpoint C1; then, island by island in game order, U10 (lesson support), U11 (crops and machines), the file sandbox for B2.5.1 and the SQL and logic-gate checkers (§5.7) for Archive Tower and Signal Lighthouse; U12 (the step debugger) may come late in the pass, but its first slice, the method-entry probes behind the run-time recursion check (§2 "Recursion"), lands before Hedge Maze's content. Estimate on 2026-12-13: about 50.5 rounds (44.5 to 61.5) to the launch, the recursion check included.

Original order (now the deeper pass): M0 → M1 foundation → M2 playable Home Farm slice → one milestone per island. No hard deadline. **Since 2026-12-07 (user ruling, §2):** M2 runs in 3 lanes (backend, art, play) while M1 finishes. M1 reaches `develop` first, by merge at M1 step 12; `develop` then merges into `m2-home-farm` (the reconciliation), and later backend work continues on `m2-backend`. The reconciliation lands when play's new screens are ready to take `/` (user ruling 2026-12-12, §2 "Joining the lanes"). After M2, independent islands run as parallel sessions in separate worktrees, each proposed as a card the user starts; merges into `develop` stay serial.

| M | Scope | Level | Objectives | Drills | Depends on | Done when |
|---|---|---|---|---|---|---|
| M0 | Relocate and baseline | – | – | – | – | The clone builds; the baseline is green with a JDK; disk is back at or above the floor (or the user accepts otherwise); the Blender bridge is connected; the docs reflect the new design |
| M1 | Foundation: engine, execution, bugs; port the 33 v1 objectives onto R1-R5 | – | – | – | M0 | Every confirmed bug is fixed or made obsolete; steps 0-12 pass; layer 1 green; preview walkthrough. The production ask and the layer-4 smoke move to the go-live: the one launch after the first full pass (§2 "Launch scope", 2026-12-13) |
| M2 | Home Farm vertical slice: new world, Bossy, cockpit, screens, Home Farm curriculum | SL | 20 | 80 | M1 | All steps pass; layers 1-2 green; the user approves Bossy (V2), balance C1 and the preview; then the production ask |
| M3 | Market Town (B2.2.1-2, B2.4.1-3) + melons puzzle crop | SL | 11 | 40 | M2 | Island done-when (below); balance checkpoint C2 |
| M4 | Harbor Warehouse (B2.2.3-4) | SL | 4 | 12 | M3 | Island done-when |
| M5 | Clockwork Workshop (B3.1.1-5), multi-file UI + UML renderer | SL | 8 | 30 | M2 | Island done-when |
| M6 | Archive Tower (B2.5.1, A3.1.1, A3.2.1-7, A3.3.1-3), sql.js runtime | SL | 13 | 62 | M2 | Island done-when |
| M7 | Signal Lighthouse (A1.2.1-5), gate simulator | SL | 7 | 30 | M2 | Island done-when |
| M8 | Windmill Works (A1.1.8, A1.3.3, A2.4.4) | SL | 4 | 18 | M4 (queue) | Island done-when |
| **M9** | **SL gate** (cumulative SL totals) | SL | 67 | 272 | all SL islands | Four-layer check passes; balance checkpoint C3; then the production ask |
| M10 | Hedge Maze (B2.4.4-5), call-stack view; gourds puzzle crop | HL | 4 | 14 | M9 | Island done-when |
| M11 | Workshop HL wing (B3.2.1-5) | HL | 8 | 30 | M9 | Island done-when |
| M12 | Harbor HL wing (B4.1.1-6); companion planting = hash maps | HL | 10 | 36 | M10, M11 | Island done-when |
| M13 | Archive HL wing (A3.3.4-6) | HL | 4 | 18 | M9 | Island done-when |
| M14 | Windmill HL wing (A1.3.6-7, A2.4.2-3) | HL | 5 | 24 | M9 | Island done-when |
| M15 | Observatory (A4.2.1-3, A4.3.1-10) + plots | HL | 13 | 65 | M12 | Island done-when; balance checkpoint C4 |
| **M16** | **Final** (cumulative totals; plus 77 lessons) | all | **111** | **459** | all islands | Final four-layer check passes; then the production ask |

**Each island is done when:**
- `coverage:ib --island <id>` passes, along with `engine:verify` and `content:verify`.
- All four agent gates are clean: blind solver, cheater, IB reviewer, style reviewer.
- Layer 1 and the island's layer-2 checks pass, with a proof pack.
- A private preview is up and **the user has approved it**.
- The `mN-done` tag is pushed.

**Parallel sessions** (each in its own worktree, touching only its `content/islands/<id>/`, `engine/src/farmbots/islands/<id>/` and `art/islands/<id>/`):
- After M2: M3, M5, M6 and M7 in parallel; M4 after M3, then M8.
- After M9: M10, M11, M13 and M14 in parallel; M12 after M10 and M11; then M15.
- Each shared platform file has a single owner: today the backend lane or the play lane (CLAUDE.md, "Lanes"). Island sessions never edit platform files.

### M0: Relocate and baseline

Steps (plan): 1 commit the staged work; 2 clone to `~/Developer/farm-bots`, tags, `develop`, push; 3 new session there; 4 Java (Corretto 17, `scripts/java-env.mjs`); 5 read-only disk scan, each deletion approved individually; 6 baseline (`npm ci`, lint, typecheck, test, `engine:build`, `engine:verify`) recorded in `proof/M0/`; 7 Blender add-on update; 8 hygiene commit; 9 Vercel CLI update, link, Deployment Protection read, `vercel.ts`; 10 docs; 11 project memories. Status: approved by the user on 2026-12-06 with one item open (the user starts the Blender MCP bridge; nothing needs it before M2). Details: [MEMORY.md](MEMORY.md), proof pack `proof/M0/2026-12-06-6dc1e65/`.

### M1: Foundation (engine, execution, bugs)

Known bugs from the plan's code reading:

| ID | Bug |
|---|---|
| F1 | Production runs no player code: the `DemoRunner` default returns a notice, so all 16 write-the-line drills mark correct answers wrong. M0 check: this is the `develop` code (since 6dc1e65); the live production deploy predates `DemoRunner` and defaults to `SandboxRunner` (§7) |
| F2 | Every objective is passable without the concept: checks read player-chosen `watch()` values, and engine mutators are public (`farm.setSignal(...)` solves pass-the-tokens) |
| F3 | Players get permanently stuck at grid-totals: the sanitizer wipes the `2d-arrays` streak every run |
| F4 | The "persistent farm" reseeds every tile as ripe wheat each run |
| F5 | The 3D view ignores real state: every crop renders as wheat, the island is fixed at 9×9 so 10-wide farms wrap, 1,280 separate wheat meshes, and a ~30-primitive panda with no rig |

The step table also cites bug IDs from the plan's audit. [docs/bugs.md](docs/bugs.md) defines them (C1-C15, bugs S1-S9 and the unnumbered defects), pinned to tag `phase0-baseline`. Bugs S1-S9 are not spikes S1-S3: write "bug S2" or "spike S2".

| # | Step | Acceptance (the test that proves it) |
|---|---|---|
| 0 | Spikes S1-S3 | Pass/fail recorded in `docs/spikes.md` |
| 1 | Toolchain: `engine:build` produces `farmbots.jar` plus `engineHash` | Clean build ≤ 30 s; a non-17 JDK gives a named error (`tests/engine/toolchain.test.mjs`) |
| 2 | Port the engine to the `farmbots` module: BudgetStop, Watchdog, envelope, caps | `farm.setSignal(...)` fails to compile; `catch(Exception)` can't swallow the budget stop; a tick-free `while(true)` returns `time_limit` with partial frames within 6.5 s; a 50k-frame attempt still yields an envelope ≤ 2 MB (fixes bug S1 together with steps 3 and 4) |
| 3 | Gate + FeatureSet + StructureRules + source map | An allow/deny corpus of at least 80 cases (90 built) is 100% correct, including `System.exit` spelled with a unicode escape (backslash-u-0053 for the "S"), `Class.forName`, and a banned word inside a comment (allowed). Diagnostics land on the exact editor line/column (fixes C11, C12, bug S5) |
| 4 | Harness, CaseRng, Shelf/Ledger, CheckDsl | Same seed gives a byte-identical verdict; a fresh loader resets static fields |
| 5 | Registry + `content:gen`; port the existing 33 objectives onto R1-R5 (Home Farm / Market Town scenarios; the 3 recursion objectives go to Hedge Maze, user ruling 2026-12-08). Fix `yield`→`cropYield` (done in M0), the First Sprout starter, harvest-til-done deltas and nested-loop rules | 33/33 solutions pass on 50 seeds (R4; user ruling 2026-12-06, kept for the first pass on 2026-12-08); 33/33 starters compile and fail; drift test green. The ≥ 2 failing fakes per objective move to the deeper pass (user ruling 2026-12-08) |
| 6 | Contract v2, runner selection, LocalRunner, test-only MockRunner; **delete DemoRunner** | Typos and forbidden combinations throw; malformed or oversized envelope gives `infra_error` (fixes C1, C2, C3, C8, C13, C14, bugs S2 and S3; C15 together with steps 9 and 10) |
| 7 | `runner:snapshot` + SandboxRunner (`persistent:false`, deny-all, exit-code map) | Mocked unit tests, plus a live 10-run smoke with p50 ≤ 4.5 s (`npm run test:sandbox`) (fixes bugs S4 and S9) |
| 8 | Route hardening: BotID, 400/403/409/413/429/503 mapping, `app/error.tsx` | A production-mode `curl` without BotID gets 403. Then **show the exact WAF rule and apply it via CLI** (fixes bug S6, C9) |
| 9 | SaveV2, migration notice, reducer, export/import; the world simulation, crops and research wait for the deeper pass (§2 "Save scope") | Identical code run 3 times earns 1 credit; export→import round-trips exactly; bad checksum or newer schema rejected; 2d-arrays stall impossible (fixes the mastery bugs; the moisture-0 fix comes with the world simulation; bug S8 is refuted, so only SaveV2's `long` tick is needed) |
| 10 | Client wiring: single-flight RunController that commits the SaveV2 change when the reply arrives, the client save store, `run.call` (the visible call of a method challenge, at the play lane's request), `objectiveId` echoed, catalog bundled at build. Playback ≤ 20 s with skip is the play lane's (M2). The v1 page and its write-the-line drills are not rewired: the page runs v1 content and leaves at play's cutover, and drills come in the deeper pass (§2 "Breadth-first") | C3, C5, C6 and C15's rules pass as RunController tests (`tests/backend/`, `tests/frontend-state.test.ts`): one run at a time; the save commits when the reply arrives, never from a reply for another objective; a non-ok result never changes passes, mastery, saved code or the world (its failing test is written before step 6); crash and endless-loop runs move only the help counters (§2 "Crash runs"). C1, C2, C4 and C7 live in the v1 page and drills and leave with them at cutover |
| 11 | Debug-run backend: **moved to M2 step 5** (spike S3 failed; instrumentation tracer per §5.4) | 10 golden traces match their expected trace tables and the JDI oracle |
| 12 | Proof pack. The **production ask** (enable the sandbox runner in production, BotID, fast-forward `main`; the WAF rule is already live since 2026-12-13) moves to the go-live: the one launch after the first full pass (§2 "Launch scope", 2026-12-13) | Layer-1 suite green; preview walkthrough; the live smoke test (layer 4) follows the go-ahead at the go-live |

| Spike | Pass | Fail → fallback |
|---|---|---|
| Spike S1, Sandbox (1 day) | Snapshot ≤ 2 GB; create p50 ≤ 1.5 s; end-to-end p50 ≤ 4.5 s and p95 ≤ 9 s; ≤ 3 CPU-s per run | Ask the user about pooled warm sandboxes (a shared microVM with a fresh JVM, Unix user and wipe per run; about 2× throughput, p50 ≈ 2.5 s) |
| Spike S2, in-process Gate + compile (1 day) | Cold p95 ≤ 1.5 s on 1 vCPU | An AppCDS archive in G |
| Spike S3, JDI (2 days) | 20,000 line steps with locals in ≤ 3 s p95; 10 golden programs exact | Approximate instrumentation (labelled) or a 5,000-step cap. **Result 2026-12-06:** failed on speed (p95 10-13 s; 10/10 exact). Ruled: instrumentation tracer with the JDI recorder as its oracle (§2, §5.4) |

### M2: Home Farm vertical slice

Content: **20 objectives / 80 drills** covering B1.1.1-4, B2.1.1-4 and B2.3.1-4, built on the beginner ladder ported in M1 and brought to R1-R5. New this milestone: try/catch/finally objectives, with drone errors as real exceptions; debugging objectives that require breakpoints and trace tables; a problem-spec objective (write tests that catch hidden buggy versions); flowchart drills. Also the petal-flower puzzle crop (max search), research tree v1 and economy params. **Balance checkpoint C1: the user plays and decides.**

| # | Step | Acceptance (proof) |
|---|---|---|
| 1 | Baseline capture: current screens at 3 viewports (1024, 1440, 1920 px), benchmark, bundle, load metrics (web-vitals 6.2.3 + long-task TBT, 4x CPU) | PNGs + JSON in `proof/M2/baseline` |
| 2 | **Ask:** HDRI download batch 1 (§6.7); write `art/LICENSES.md`. Note (2026-12-13): no HDRI is used; the two downloaded files are deletion candidates, and the founder decides | Approval logged |
| 3 | FarmModel, PlaybackController, zustand stores | Matches the old `deriveState` on every fixture; seek ≤ 64 steps; page re-renders ≤ 2/s during playback (profiler trace) |
| 4 | Tailwind, tokens, fonts, SVG icons | Contrast and undefined-variable tests pass; no emoji glyphs |
| 5 | Cockpit, focus mode, responsive layout, Monaco (self-hosted, tabs, autocomplete), debugger UI; old scene still mounted. Also the debug-run backend moved from M1 step 11: instrumentation spike first, then the tracer (§5.4) | Zero third-party requests; full run keyboard-only; axe clean; 10 golden traces match the JDI oracle |
| 6 | Asset pipeline end to end on a test asset | Contract test passes; renaming a clip makes it fail (both logs) |
| 7 | Spike V1 (performance + look, greybox) | V1 criteria below |
| 8 | Bossy through gates V2 (quality, user approval) and V3 (fur) | User approval recorded against `sourceHash` |
| 9 | Home Farm art, crops, field system, shaders | Catalog-fit test; rendered state equals FarmModel; budgets met |
| 10 | Bossy runtime, cursor, camera | State-machine tests; Bossy arrives at the same moment at 30/60/144 Hz (video) |
| 11 | Title, Map, Results, Growth tree (skill map; replaces Research), Settings, Codex, onboarding; fly-to with a stub island | After 10 round trips, geometry and texture counts return to baseline (leak JSON) |
| 12 | Home Farm content: 20 objectives / 80 drills through the full agent pipeline | `coverage:ib --island home-farm` passes; all four agent gates clean |
| 13 | Juice and audio; music re-encode | Every cue has a reduced-motion variant; SFX cap tested (video + checklist) |
| 14 | SVG fallback board, WebGL context-loss recovery, render governor, docs; balance checkpoint C1; preview; **production ask** | Playable with WebGL off; hidden tab issues 0 animation frames; budgets + web vitals green; proof pack |

| Spike | Pass | Fallback |
|---|---|---|
| V1 Performance and look: greybox Home Farm at 60k triangles, a full 12×8 field, a 12k-triangle skinned placeholder | High p95 ≤ 12 ms on the M2 at 1440×900 @2× (note 2026-12-13: High's pixel-ratio cap is now 1.75, not 2×; the world lane re-measures this 12 ms gate in the port, and the sample measured 13–15 ms of GPU time at 1440 × 900 × 1.5); Lite p95 ≤ 33 ms under emulated mid-range mobile throttling; scene ready ≤ 4 s on Fast 4G. Also decides AgX vs Neutral tone mapping and the HDRI | Drop AO, use 4 clumps per tile, cache shadows, SMAA, cap pixel ratio at 1.25 |
| V2 Bossy quality: turntable, expression sheet, 4 poses, in-engine frames at about 100 px tall and at title close-up | ≤ 12k triangles, ≤ 4 influences per vertex, seamless loops, ≤ 1.6 MB; **the user's approval** | After 3 rejected rounds: (1) author a cage through the bridge and store it as data the build script loads; (2) a CC0 base mesh (download approval needed); (3) last resort: an improved code-built panda behind a flag. Paid AI generation only if the user asks |
| V3 Fur: A = sculpted clumps + strand normal + sheen; B = A + 8–12 shells (High only); C = A + silhouette fins | The user picks from side-by-side frames; B/C cost ≤ 1.5 ms on the M2 | A everywhere |
| V4 Export fidelity | Sheen, morph names, `_SWAY` and actions survive export | Set them in code by name |
| V5 Delivery | Vercel compresses `.glb`/`.hdr` and caches hashed assets as immutable | – |

**Visual-bug disposition** (each verified by a test or screenshot):

| Bug | Fix |
|---|---|
| HUD under toolbar | One top-bar grid (`elementFromPoint` at 3 viewports) |
| Off-centre banner | Flex wrapper |
| "Editing" badge during runs | One `sessionPhase` state |
| 10-wide wrap; scarecrow overlap | 12×8 socket, props outside it |
| Every crop is wheat; fake ripe field | Instanced per-crop stages driven by FarmModel |
| Empty harvest plays full feedback | HarvestEmpty clip + soft thud |
| Reduced-motion leaks | Coins removed; grain static |
| Speed depends on refresh rate | Frame-time damping |
| AO not DPR-scaled (`IslandFarm.tsx:386-388`) | N8AO inside the composer |
| Deprecated shadow / Clock APIs | Replaced |
| No WebGL fallback | Canvas `fallback`, SVG board, context restore |
| `--font-sans` undefined | Tokens |
| Music preference ignored | Read back on load |
| 1,280 meshes | Instancing |
| Render loop never pauses | RenderGovernor |
| Shooting-star leak | Removed, plus a pooling/dispose leak test |
| 150 ms page re-renders | External store with selectors |
| Unlabelled canvas | Label + Field table |
| Drag-only windows | Windows removed; keyboard splitters |
| ~2:1 muted text | 6.6:1 |
| Mobile collisions and faded farm | Phones are unsupported (§2, 2026-12-07): below 1024 px a notice replaces the game |

Also fixed: playback recomputing from frame 0; the Monaco CDN dependency and font-name mismatch; emoji toolbar glyphs; the celebration hidden from screen readers; tabs without arrow keys. `eslint-config-next` stays 16.2.9 with Next 15 (user ruling 2026-12-07).

---

## 9. Verification: the quadruple check

Every milestone runs layers 1-2; M9 and M16 run all four.

**Layer 1: automated suite** (`npm run verify:all`, locally and in GitHub Actions; the repo is public, so standard runners cost nothing)
- Typecheck, lint, unit tests (including save export/import and migration).
- Every reference across 50 seeds plus variants; starters and fakes must fail.
- Every drill key re-executed; IB coverage for every island shipped so far (77/77 at M16).
- Asset sync: each `.blend` hash matches its export settings and GLB hash; budgets respected; no orphan GLBs; every clip, node and morph name the code references exists.
- axe-core (WCAG 2.2 AA) on every screen state.
- **Pass:** 0 failures, 0 unexplained skips, 0 serious or critical accessibility issues.

**Layer 2: browser** (Playwright on Chromium, Firefox and WebKit on this laptop; widths 1024, 1440, 1920, plus one check at 800 px that the notice replaces the game)
- Flows: onboarding; the help ladder (fail → hints → 5 fails → solution → assisted → variant → mastered); every drill type; breakpoints and trace table; challenge-paid unlocks and island travel; export/import; reload; reduced motion; keyboard-only.
- Visual regression: frozen clock, seeded scene, fixed camera; one pinned baseline OS; ≤ 0.5% pixel difference; DOM overflow checks.
- Scripted full playthrough with reference solutions: a screenshot per objective, a video per island, 0 console errors, 0 failed requests.
- Performance: web-vitals 6.2.3 (LCP, INP, CLS) and summed long-task TBT in headless Chrome with a 4x CPU slowdown, on the title and cockpit (LCP < 2.5 s, INP < 200 ms, CLS < 0.1, TBT < 200 ms); Lighthouse CI with the desktop preset on top (`npm run perf:budget`, `lighthouserc.json`, median of 3 runs: LCP < 2.5 s, CLS < 0.1, TBT < 200 ms, script ≤ 150 KB on the landing page and ≤ 300 KB elsewhere; user ruling 2026-12-12, which replaces 2026-12-07's "no Lighthouse"); initial JS < 300 KB gzipped; High-tier p95 frame ≤ 12 ms on the M2 (the M1-floor gate), with the scripted camera benchmark at `/dev/bench`.

**Layer 3: adversarial audit** (fresh agents, shared defect template)
- Curriculum: every code vs the transcriptions; all objectives and lessons; ≥ 30% of drills sampled.
- Bugs: malformed saves, rapid input, huge output, infinite loops, offline, full storage.
- Visuals: every screenshot vs the M2 spec.
- Blender: a headless `blender -b` re-export must match the shipped GLBs, including names, scale and origin.
- **Pass:** no open critical or major defects, and every fix re-checked by a different fresh agent.

**Layer 4: production smoke** (only after a go-ahead)
- The deployed commit equals the approved tag.
- Clean console at 1024 and 1440 px.
- Timed cold and warm Java runs through the sandbox; one SQL drill; one gate drill.
- Export/import works; runtime logs clean for 30 min.
- A rollback is prepared but runs only with approval.

**Proof pack:** `proof/<M>/<date>-<sha>/README.md` is a table of layer / command / result / evidence: screenshots at key states, real test output, live URL plus step walkthrough, and metrics. Heavy artefacts are zipped onto that milestone's GitHub Release.

---

## 10. Tripwires and approvals

| Action | Status |
|---|---|
| Commit staged work in the iCloud checkout; clone to `~/Developer/farm-bots`; new session there | Approved; done in M0 |
| Install Amazon Corretto 17 (no-password user install; URL and size shown first); update the Blender MCP add-on | Approved; done in M0 |
| Disk scan | Approved. **Every deletion asked individually** |
| Delete the iCloud " 2" duplicates in the old checkout (`.git/refs/heads/codex/farm-bots-full-implementation 2`, `.git/index 2`, `.git/index 3`, `build/engine 2`) | Approved and done in M0, along with the backup's `node_modules` (643 MB) and `.next` (268 MB) |
| `git rm` superseded files (handoff folder + zip, `island*.html`, `PixelFarm.tsx`, reference MP4s, Rive dependency) | Approved; done in M0. The 4 unused Quaternius GLBs go in M2, once their replacements ship |
| Re-encode the 21 music tracks to about 112 kbps AAC | Approved |
| New npm dependencies on the approved list (below) | Approved by the plan; pin exact versions |
| Any dependency not on the list | Ask |
| Asset downloads (Poly Haven CC0 HDRIs/textures) | Ask per batch, listing filename, source and size |
| GitHub push + private Vercel preview per milestone | Approved (never `main`) |
| Hobby WAF rate-limit rule | Approved to apply via CLI after showing the user the exact rule (M1 step 8). Applied 2026-12-13 after the user's yes ("Apply it now"), so the step-12 production ask no longer includes it |
| Production deploy, alias rename, enabling Sandbox in production, fast-forwarding `main` | **Explicit go-ahead each time** |
| Changing Deployment Protection | Ask first |
| Any paid tier, new external service or account (e.g. a rate-limit store if Hobby WAF lacks rate limits) | **Hard stop, ask** |
| Paid 3D generation credits | Not planned. Ask if the scripted Bossy fails its quality gate |
| Higgsfield skills | Never (quarantined; see [CLAUDE.md](CLAUDE.md)) |

**Approved new dependencies** (all pinned to exact versions): `@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing`, `postprocessing`, `zustand`, `botid`, `tailwindcss` + `@tailwindcss/postcss`, `monaco-editor` (self-hosted), `sql.js` (M6; MIT licence, ruling 2026-12-22), `web-vitals`; dev: `@gltf-transform/*`, `sharp`, `stats-gl`, `@playwright/test`, `@axe-core/playwright`, `@vitest/coverage-v8` (user ruling 2026-12-06). Also approved 2026-12-06: the JaCoCo 0.8.16 agent and CLI jars, fetched from Maven Central against pinned SHA-256 checksums and never committed. `@vercel/sandbox` (now ^2.2.1) is pinned exactly in M1, and sql.js when it is added. Lighthouse CI 0.17.0 runs through `npx` in `perf:budget`, as on the Dec 11 proof-gate branch (user ruling 2026-12-12). Existing v1 dependencies keep their caret ranges until their milestone replaces or pins them.

**User gates:** every milestone end (preview + proof pack); Bossy V2/V3; each island's brief and its live standalone page (§2 "Island build order"); balance C1-C4; downloads; deletions; production. Anything with more than one defensible outcome goes to the user with a recommendation (AskUserQuestion). **Agent output never counts as user approval.**

**Forensic protocol for every bug:** reproduce first, failing test, single root cause, minimal fix, re-run plus regression check.

---

## 11. Risks

| Risk | Mitigation |
|---|---|
| **Hobby capacity:** about 5,000 runs per month and about 20 per minute in a burst; a full class could exhaust it | Going beyond it is a paid tier, so that is the user's decision |
| **Content volume** (111 objectives / 459 drills) | M2 measures authoring speed before the parallel waves start |
| **Agents solve better than beginners** | The user's playtests outrank the blind solver's numbers |
| **Wrong transcriptions** | Every code needs ≥ 2 sources; the syllabus file changes only through a reviewed PR |
| **Corretto drift** | Refresh snapshot G monthly |
| **BotID Basic** stops only unsophisticated bots; Deep Analysis is Pro-only | WAF rate limit, body cap, semaphore; Pro is the user's decision |
| **Pinning** | Pin `@vercel/sandbox` and sql.js to exact versions |
| **Public repo:** answers are readable | Accepted by the user |
| **SQLite gaps** (materialised views) | Simulated and labelled |
