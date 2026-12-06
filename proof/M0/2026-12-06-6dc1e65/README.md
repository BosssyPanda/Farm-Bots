# M0 proof pack: relocate and baseline

- Date: 2026-12-06
- Repo: `~/Developer/farm-bots`, branch `develop`. Home-directory paths in the logs are shown as `~`: redacted before commit, nothing else in the logs changed
- Baseline commit: `6dc1e65` (tag `phase0-baseline`)
- M0 commits on top: `bfddb64` (fix: `yield` helper renamed for JDK 17), `eca575f` (chore: JDK 17 pin, superseded files removed)
- Toolchain: Amazon Corretto 17.0.21.1 at `~/Library/Java/JavaVirtualMachines/amazon-corretto-17.jdk` (user install, no admin password), Node v22.22.0 locally, Vercel CLI 68.6.0

## Baseline runs

All commands ran from the repo root with JDK 17 pinned by `scripts/java-env.mjs`. Times are wall clock from `time`.

| # | Step | Result | Time | Evidence |
|---|------|--------|------|----------|
| 01 | `npm ci --no-audit --no-fund` | exit 0, 484 packages | 1:24.19 | `01-npm-ci.log` |
| 02 | `npm run lint` | exit 0 | 37.1 s | `02-lint.log` |
| 03 | `npm run typecheck` | exit 0 | 6.5 s | `03-typecheck.log` |
| 04 | `npm run test` | exit 0, 14 files, 64/64 tests | 13.9 s | `04-test.log` |
| 05 | `npm run engine:build` | exit 0 | 2.7 s | `05-engine-build.log` |
| 06 | `npm run engine:verify` | **exit 1**: `invalid use of a restricted identifier 'yield'` (Java 14+ reserves `yield`) | 8.4 s | `06-engine-verify.log` |
| 07 | `engine:build` after the rename to `cropYield` | exit 0 | 2.9 s | `07-engine-build-after-yield-fix.log` |
| 08 | `engine:verify` after the rename | exit 0, 46 PASS, 0 FAIL | 1:08.74 | `08-engine-verify-after-yield-fix.log` |
| 09 | `npm run test` after the rename | exit 0, 64/64 | 14.0 s | `09-test-after-yield-fix.log` |
| 10 | `npm run lint` after the hygiene commit | exit 0 | 32.3 s | `10-lint-after-hygiene.log` |
| 11 | `npm run typecheck` after the hygiene commit | exit 0 | 4.0 s | `11-typecheck-after-hygiene.log` |
| 12 | `npm run test` after the hygiene commit | exit 0, 64/64 (includes new `tests/java-env.test.mjs`) | 9.4 s | `12-test-after-hygiene.log` |
| 13 | `npm run build` after the hygiene commit | exit 0, compiled in 34.2 s; `/` first-load JS 213 kB, shared 103 kB | 1:39.9 | `13-build-after-hygiene.log` |

Root cause of step 06: the reference solution and the lesson text named a helper method `yield`, which javac 17 rejects. Minimal fix: rename it to `cropYield` in 8 places across `engine/Objectives.java`, `engine/Objective.java` and `engine/solutions/compose-helpers.java`. The save key `yield-engine` is unchanged.

## Approvals (asked with recommendations, answered by the user)

| Decision | Answer |
|----------|--------|
| Download Amazon Corretto 17 (about 320 MB archive, checksum-verified, user install) | Download (rec) |
| Delete `node_modules` (643 MB) in the frozen iCloud backup checkout | Delete (rec) |
| Delete `.next` (268 MB) in the frozen iCloud backup checkout | Delete (rec) |
| Clear Chrome's cache (3.7 GB) | Keep |
| Turn on Vercel Deployment Protection for previews | Turn on (rec) |
| Update the Vercel CLI | Update (rec), now 68.6.0 |
| Delete the iCloud " 2" duplicate files inside the backup's `.git` | Delete (rec) |
| Clear the npm download cache (`~/.npm/_cacache`, 1.1 GB) | Clear (rec) |

## Disk

| Point | Free space |
|-------|-----------|
| Handoff from the parent session | 41 GiB |
| After the npm cache clear | 43.1 GB |
| After the docs rewrite (`diskutil info /`, container free) | 42.7 GB (40 GiB) |
| At this report (`diskutil info /`, container free) | 45.9 GB |

Floor: 40-50 GB. Met at 45.9 GB. Free space moves with macOS swap on this 8 GB machine (11 GB in `/System/Volumes/VM` at the earlier reading; `vm.swapusage` 6.2 GB used at this report); a restart returns most of it.

## Platform state

| Item | State | How verified |
|------|-------|--------------|
| Vercel project link | `farm-bots`, `.vercel/project.json` (gitignored) | `vercel project inspect` |
| Deployment Protection | Vercel Authentication, Standard Protection (`all_except_custom_domains`) | Production domain returned 200; a preview URL returned 302 to the Vercel login |
| Project config | `vercel.ts` (framework `nextjs`) replaces `vercel.json` | file in `eca575f` |
| Blender MCP add-on | updated to protocol 18 (previous protocol 15 kept as `.bak`) | file headers in `~/Library/Application Support/Blender/5.1/scripts/addons/` |
| Blender MCP bridge | not running: "Could not connect to Blender at localhost:9876" | `get_addon_status` at this report |
| `develop` on GitHub | `dd5d1ca` (docs rewrite) pushed | `git rev-parse origin/develop` |
| Preview of `dd5d1ca` | READY, login-protected (`dpl_EepWN8FT9r58UTQomqRPAj1id65f`) | `vercel api /v6/deployments` |

## M0 done-when (plan)

| Criterion | Result | Evidence |
|-----------|--------|----------|
| The clone builds | Pass | Run 13 (`next build`, Node 22); the `dd5d1ca` preview built READY on Vercel (project Node 24.x) |
| The baseline is green with a JDK | Pass after one fix | Runs 01-12; run 06 failed on `yield`, fixed in `bfddb64` |
| Disk at or above the floor | Pass | 45.9 GB (Disk) |
| The Blender bridge is connected | **Open** | User: open Blender, 3D Viewport sidebar (N), MCP for Blender, Start MCP Server. Claude then re-runs `get_addon_status` |
| The docs reflect the new design | Pass | `dd5d1ca`: AGENTS.md, CLAUDE.md, OUTLINE.md, MEMORY.md, `docs/agents/`, `docs/content/STYLE.md`, `content/ib/SOURCES.md` |

Production findings and plan gaps found during M0 (nothing changed in production): [MEMORY.md](../../../MEMORY.md), sections "Now" and "Open questions".

## Residual risks

- Local Node is v22.22.0; Vercel builds on Node 24.x. Runs 01-13 pass on 22, and the `dd5d1ca` preview build passed on Vercel.
- `eslint-config-next` is ^16.2.9 against `next` ^15.1.6. Lint passes today; the plan aligns them in M2.
- `lib/runner/local.ts` still finds Java its old way (works through the `/usr/bin` shims). M1 rewrites it.
