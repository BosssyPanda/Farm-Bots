# Adding an island to the blocky host

An island is data plus its own code. The host (`components/world/host/`) names no island. Market Town (`market-town/`) is the worked
example; Home Farm (`home-farm/`) is the drone-field one. Every island is its own download: the host loads its world module on
first visit, so Home Farm's first load never grows.

## What you write (island `<id>`, folder `components/world/islands/<id>/`)

| File | Runs in | Holds |
|---|---|---|
| `blockyBuild.ts` | island worker | `build<Island>(seed)`: the voxel build, meshed, plus the island's `site` (plain data: anchors, signs, perches; no functions, no `Map`). Return `IslandBuild<Site>`. |
| `blockyScene.ts` | page | `IslandScene`: `id`, `seed`, `sky {opening, order}`, `camera` (pose tables), `screen` (the signs' words), `world: () => import("./blockyWorld")`. |
| `blockyWorld.ts` | page, own chunk | `createIslandWorld(ctx, payload, {pointer})`, `createStage(host)` (how a run plays), optional `createDemo(host)` (dev page only). |
| `<stage>.ts` | page, own chunk | Pure helpers for the stage; test them with the captured runs under `fixtures/engine/<id>/`. |

The island's `.mjs` world, buildings and cast live in `components/world/blocky/islands/<name>/`, ported from the look sample as
written (first line lists the change codes D0.. and the sample commit). Each port keeps a `.d.mts` beside it (tsconfig has `allowJs: false`).

## Register it (two lines, nothing else in the host)

1. `blockyScenes.ts`: `"<id>": checkIslandScene(<ID>_SCENE)` (checks the sky order, the camera tour and the screen text at import).
2. `blockyBuilders.ts`: `"<id>": build<Island>`. Worker-only: the page never imports this file.
   Never edit `registry.generated.json` by hand.

## Hooks the host already gives you

- Camera: `scene.camera` is a `RigIsland`: `poses` (name to `{tx,ty,tz,distance,azimuth,elevation,span?}`), `field` (the stage rectangle the
  run frames), `win` (the pull-back pose), `tour` (pose names; `field` is allowed). Omitted tables fall back to Home Farm's.
- Sky: `opening` must be the first button of `screen.times`. A time the store never offers (Market's `morning`) needs a preset in
  `shared/timeofday.mjs` and a place in `SKY_TIMES` (`host/islandScene.ts`). `order` is the day cycle's order.
- Palette: append new block colours AFTER the last entry of `blocky/grid.mjs` (colour indexes in worker arrays must not shift).
- Stage: `createStage(host)` gets `{ctx, world, payload, rig, bus, tweens, timeline, resetVictory, returnToHero}` and returns
  `{sync(clock, reply, now, reduced, call), busy}`. Listen to `bus` `run:start` and `run:win`; the host fires the win through
  `blockyVictory.ts` and the camera's `pullBackWin`. `reply` is the run (`start`, `call {method,args,returned,expected}`, `frames`).
- Draw calls: build the cast and any repeated parts from shared geometries and pass their roots to `blocky/batch.mjs`
  `createBatcher(roots, scene)`; call `update()` each frame after they move.

## Checks before you open a PR

1. `npx tsc --noEmit`, `npm run lint`, `npx vitest run tests/world` (add: scene data, payload clone, stage helpers on captured runs).
2. `/dev/world/blocky?island=<id>` shows the island; `window.__blocky.renderStats()` and `.sceneReport()` give draw calls and triangles.
3. Budgets (founder): at most 250k triangles and 150 draw calls at the costliest frame (shadow frame included), island chunk at most
   400 KB gzipped, and `scripts/budget.mjs` unchanged for Home Farm's first load.
4. `island.json` keeps `live: false`; opening an island is the founder's decision.
