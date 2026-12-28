# Migration status

## Phases

- [x] 00-python-fixtures.md
- [ ] 01-scaffold.md
- [ ] 02-geometry-config-camera.md
- [ ] 03-models-graph-repositories.md
- [ ] 04-services-train-railway.md
- [ ] 05-states-events-targets-controllers.md
- [ ] 06-canvas-renderer-draw-utils.md
- [ ] 07-app-shell-home-setup-ui.md
- [ ] 08-simulation-timetable-ui.md
- [ ] 09-verification-deploy.md

## Current phase

`01-scaffold.md`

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
