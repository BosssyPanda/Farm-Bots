# Farm Bots: Archipelago (outline)

One page. The spec is [AGENTS.md](AGENTS.md); how to work here is [CLAUDE.md](CLAUDE.md); the current state is [MEMORY.md](MEMORY.md). Design locked 2026-12-06; the code is still v1 until M1 and M2 land.

## The game

You write real Java 17 to run **Bossy**, a confident-foreman panda with a drone-pack, across a 3D archipelago of islands floating above the clouds. Every island teaches part of the IB Diploma Programme Computer Science guide (first examined May 2027): all 77 in-scope understandings (every programming-related one plus the Theme A extras), SL first, then the HL wings. Your code runs in a server sandbox against hidden randomized tests plus structure checks and operation counts, so only code that really uses the concept passes. The browser then replays the run: Bossy flies, plants, harvests and reacts.

- Free public link, no accounts. Progress stays in your browser, with an export/import save file.
- A website for laptops and desktops (windows at least 1024 px wide); no phone layout and no app.

## The islands

| # | Island | Bossy's goal | Teaches | Level | Milestone |
|---|---|---|---|---|---|
| 1 | Home Farm (hub) | "Fields won't plant themselves." | Specs and flowcharts, variables, strings, exceptions, debugging, selection, loops, methods | SL | M2 |
| 2 | Market Town | "Stalls are chaos. Sort them." | Arrays, ArrayList, Big-O, linear and binary search, bubble and selection sort | SL | M3 |
| 3 | Clockwork Workshop | "Machines need blueprints." | Classes, UML, encapsulation; HL: inheritance, polymorphism, design patterns | SL + HL wing | M5, M11 |
| 4 | Harbor Warehouse | "Crates in, crates out." | Stacks, queues; HL: linked lists, BST, sets, hash maps | SL + HL wing | M4, M12 |
| 5 | Archive Tower | "Every harvest gets recorded." | File I/O, database design, SQL; HL: aggregates, views, transactions | SL + HL wing | M6, M13 |
| 6 | Signal Lighthouse | "Talk to ships in ones and zeros." | Binary and hex, logic gates, truth tables, K-maps | SL | M7 |
| 7 | Windmill Works | "Keep the mill turning." | Run-length encoding, scheduling, encryption; HL: control loops, SQL injection and XSS, input validation | SL + HL wing | M8, M14 |
| 8 | Hedge Maze | "Find the way out. Then find it faster." | Recursion | HL | M10 |
| 9 | Observatory | "Predict the harvest before it happens." | Machine-learning algorithms | HL | M15 |

77 understandings (44 SL+HL, 33 HL-only), taught through 111 objectives, 459 drills and 77 lessons (planned).

## How a session plays

1. Walk through the concept's 4 to 6 short Bossy steps (Watch, Predict, Tweak, Fill, Fix, Write); each pays XP once.
2. Solve its gate challenge on a seeded plot; hidden tests decide. The first pass pays XP and unlocks the concept's power (commands, Java features, crops, machines, field size). Players may test out of a topic on an open island.
3. Automate the Home Farm with your own Farm Program; harvests pay coins, which buy only skins and decorations.
4. Open the next island once 75% of this island's gate challenges are passed. XP, levels, a daily goal, a streak and Daily Review keep the habit (universe plan v2, approved 2026-12-13).
5. Stuck? 3 hints, then a worked solution after 5 failed runs. That pass counts as "assisted" (no mastery credit) until you solve a fresh variant.

Also: a step debugger with breakpoints and trace tables, at least 5 practice drills per understanding, puzzle crops, and seeded benchmarks with personal bests.

## How it runs (target, from M1)

```
Browser (Next.js on Vercel)                          Vercel Sandbox (microVM, network denied)
  Monaco editor ── POST /api/run (contract v2) ──▶   golden snapshot: Node 24 + Corretto 17 (jlink)
                   BotID + WAF rate limit             farmbots.jar: Gate → compile → hidden tests
  3D world + inspector ◀── frames, verdict, trace ──  (fresh ClassLoader per case, operation counting)
  SQL (sql.js) and logic gates run in the browser
```

## Stack (target)

The v1 code today runs Next.js 15, three 0.184, Motion 12, GSAP 3 and `@monaco-editor/react`. The new dependencies below land in M1-M2 (sql.js in M6).

| Layer | Choice |
|---|---|
| App | Next.js 15 (App Router) + TypeScript on Vercel (Hobby plan, $0) |
| Code execution | Vercel Sandbox (free tier) with a trimmed (jlink + CDS) Amazon Corretto 17 runtime; local JDK 17 for development |
| 3D | React Three Fiber 9.8, drei 10.7, postprocessing 6.39, three 0.187.0 (WebGL2) |
| UI | Tailwind v4, the Foreman's kit (solid paper and wood, never glass), self-hosted Monaco loaded when the player reaches for the code, zustand |
| Motion | Motion for UI; GSAP for cinematics only |
| Art | Blender 5.1 build scripts → GLB (meshopt, WebP) |
| Browser runtimes | sql.js (SQL), gate simulator (logic) |
| Fonts | Fredoka, Instrument Sans, JetBrains Mono (Fraunces retired 2026-12-13) |

## Milestones

| M | What | Status |
|---|---|---|
| M0 | Relocate out of iCloud, JDK 17, baseline, docs | Done: approved 2026-12-06 (the Blender bridge start is pending) |
| M1 | Foundation: sealed engine, Sandbox execution, hidden tests, saves; fix the known bugs | In progress: spikes done; engine module, run mode, Gate, hidden-test harness and the content platform built, with all 33 v1 objectives ported onto hidden tests; contract v2, runner selection and objective runs; SaveV2 and the progress reducer; the RunController and client save store; the SandboxRunner on golden snapshot G; route hardening (steps 1-10 of 12; step 11 moved to M2). Universe plan v2: U1 done (save schema 3 with the island chain, XP, streak and coins reducers; `run.ops` for personal bests); 85 first-pass challenges in (2026-12-13); U2 stage 1 done (the lesson-step format); stages 2 and 3 wait for the allowance reset on 2026-12-18 (user ruling 2026-12-13: play lane first) |
| M2 | Home Farm slice: new 3D world, Bossy, cockpit, screens, 20 objectives | In progress: the art and play lanes started 2026-12-07, while M1 finishes. Since 2026-12-08 the first full pass replaces the slice order (below) |
| M3-M8 | SL islands: Market Town, Harbor Warehouse, Clockwork Workshop (M4 and M5 keep their numbers; players meet Clockwork Workshop first since 2026-12-22), Archive Tower, Signal Lighthouse, Windmill Works | Planned |
| M9 | SL gate: four-layer check, then the production ask | Planned |
| M10-M15 | HL: Hedge Maze, the Workshop, Harbor, Archive and Windmill wings, Observatory | Planned |
| M16 | Final four-layer check, then the production ask | Planned |

**Breadth-first since 2026-12-08 (user ruling).** The first full pass comes before any deeper island work: every in-scope IB concept with a lesson of 4 to 6 steps and its gate challenge checked by hidden random tests. Since 2026-12-12 an island is shown only with its real look; until then it is locked, "coming soon", lessons included (in previews: the launch waits for all 9 islands).

Drills, worked solutions, anti-shortcut guards (fakes, structure rules, the cheater gate) and detailed art move to the deeper pass, which works through the milestones above.

Browser proof runs at desktop widths only (user ruling 2026-12-12): Playwright at 1024, 1440 and 1920 px, axe at WCAG 2.2 AA, and Lighthouse CI budgets on top of web-vitals.

Look (user rulings 2026-12-12 and 2026-12-13): the bar is the best professional real-time 3D web work. The look is blocky: on 2026-12-13 the user approved the blocky Home Farm sample (the island, big-head Bossy and the Foreman's kit screen) to build into the game, and the kit with the Fredoka lettering is the look of the whole game. The islands float in the sky above the clouds. Each island goes from an approved brief to its own live page, then the user's live check, then the game.

Production changes only on the user's explicit go-ahead. Go-live is one launch after the first full pass, with all 9 islands and all 77 concepts (universe plan v2, approved 2026-12-13; it supersedes 2026-12-12's "Home Farm first, then grow"): the live link keeps the old game until then.

Since 2026-12-07, M2 runs in three parallel lanes while M1 finishes: backend, art and play. Each lane owns its own files and branch; pushed branches are merged, never rebased, and one heavy job runs at a time on the dev Mac ([CLAUDE.md](CLAUDE.md), "Lanes").

## Where details live

- [AGENTS.md](AGENTS.md): the locked spec (decisions, coverage map, architecture, visual spec, milestones, checks).
- [CLAUDE.md](CLAUDE.md): commands, golden rules, branch and deploy rules.
- [MEMORY.md](MEMORY.md): current state and history.
- [docs/content/STYLE.md](docs/content/STYLE.md), [docs/agents/](docs/agents/), [content/ib/SOURCES.md](content/ib/SOURCES.md): content rules, agent roles, syllabus sources.
