# Migration status

## Phases

- [x] 00-python-fixtures.md
- [x] 01-scaffold.md
- [ ] 02-geometry-config-camera.md
- [ ] 03-models-graph-repositories.md
- [ ] 04-services-train-railway.md
- [ ] 05-states-events-targets-controllers.md
- [ ] 06-canvas-renderer-draw-utils.md
- [ ] 07-app-shell-home-setup-ui.md
- [ ] 08-simulation-timetable-ui.md
- [ ] 09-verification-deploy.md

## Current phase

`02-geometry-config-camera.md`

## Decisions

- 2026-12-28: Stack = Vite + TypeScript strict + Svelte 5 + Canvas 2D + Vitest, static SPA, target root `web/`.
- 2026-12-28: Mirror Python `src/` layout/filenames/symbols in `web/src/` (snake_case allowed for 1:1 porting).
- 2026-12-28: Fixed logical canvas 1600x900, CSS-scaled, DPR-aware; DOM/Svelte overlays for all UI.
- 2026-12-28: Fixtures generated from Python reference; deterministic check passed.
- 2026-12-28: `maps/Krakow.json` fails reference load (legacy `schedule_repository` format); fixture records expected failure.

## Blockers

- None

## Phase log

- 00 fixtures: generated `geometry.json`, `config.json`, `operations.json`, `maps.json`, `interaction.json` via `MIGRATION/scripts/dump_fixtures.py`; verified byte-identical on rerun.
- 01 scaffold: completed Vite + Svelte 5 + TS strict + Vitest scaffold, `web/scripts/sync_assets.mjs` (11 maps + recursive icons + manifest), fixed 1600x900 DPR-aware canvas shell, and scaffold asset tests; `npm install`, `sync-assets`, `test`, `check`, and `build` all pass.
