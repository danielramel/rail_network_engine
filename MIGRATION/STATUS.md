# Migration status

## Phases

- [x] 00-python-fixtures.md
- [x] 01-scaffold.md
- [x] 02-geometry-config-camera.md
- [x] 03-models-graph-repositories.md
- [x] 04-services-train-railway.md
- [x] 05-states-events-targets-controllers.md
- [x] 06-canvas-renderer-draw-utils.md
- [x] 07-app-shell-home-setup-ui.md
- [x] 08-simulation-timetable-ui.md
- [x] 09-verification-deploy.md

## Current phase

All phases complete (`09-verification-deploy.md` finished).

## Decisions

- 2026-12-28: Stack = Vite + TypeScript strict + Svelte 5 + Canvas 2D + Vitest, static SPA, target root `web/`.
- 2026-12-28: Mirror Python `src/` layout/filenames/symbols in `web/src/` (snake_case allowed for 1:1 porting).
- 2026-12-28: Fixed logical canvas 1600x900, CSS-scaled, DPR-aware; DOM/Svelte overlays for all UI.
- 2026-12-28: Fixtures generated from Python reference; deterministic check passed.
- 2026-12-28: `maps/Krakow.json` fails reference load (legacy `schedule_repository` format); fixture records expected failure.

## Final notes / checklist

- [x] `cd web && npm test` passes (18 test files, 143 tests), including new `web/tests/parity.test.ts`.
- [x] `cd web && npm run check` passes (0 errors, 126 Svelte deprecation warnings).
- [x] `cd web && npm run build` passes; output is static in `web/dist/` (11 maps + manifest + icons copied, no map names bundled in JS; only manifest path appears in JS).
- [x] Forbidden stack grep clean: `rg -n "pygame|PyQt6|tkinter|networkx" web/src web/scripts` has no matches (case-insensitive check also clean, including WebGL/Pixi terms).
- [x] Reference `src/` and `maps/` untouched by migration edits (`git diff --ignore-space-at-eol -- src maps` empty; pre-existing dirty CRLF files left alone).
- [x] Cross-check: all 10 loadable maps loaded in web, serialized with `serialize_railway()`, reloaded in Python reference via `RailwaySystem.replace_from_dict()`; after `normalize_saved()` all were semantically equal to reference loads. `Krakow.json` remains the recorded legacy failure.
- [x] Static server check (`python3 -m http.server --directory web/dist`): `/`, `/maps/index.json`, URL-encoded accented map, `/icons/app.png`, and built JS asset all returned 200.
- [x] `web/README.md` documents install/dev/test/build, static deployment, sync-assets/manifest, known Krakow legacy file, Python cross-check, and the manual browser smoke checklist.
- [ ] Interactive browser smoke checklist in `web/README.md` not executed in this headless session (documented for reviewer/browser QA).

## Blockers

- None

## Phase log

- 00 fixtures: generated `geometry.json`, `config.json`, `operations.json`, `maps.json`, `interaction.json` via `MIGRATION/scripts/dump_fixtures.py`; verified byte-identical on rerun.
- 01 scaffold: completed Vite + Svelte 5 + TS strict + Vitest scaffold, `web/scripts/sync_assets.mjs` (11 maps + recursive icons + manifest), fixed 1600x900 DPR-aware canvas shell, and scaffold asset tests; `npm install`, `sync-assets`, `test`, `check`, and `build` all pass.
- 02 geometry/config/camera: ported `pyRound`/stable keys, Config, Color, `color_from_speed`, EdgeAction, Rail, Position/Node/Edge/Direction/Pose, and Camera; geometry/config/camera fixture suites (20 tests) pass; `npm run check` and `npm run build` pass. `config.json` `time_control_modes` belongs to `TimeControlMode` in `simulation_state.py` (phase 05).
- 03 models/graph/repositories: ported Time, Station, Signal, Schedule, Timetable, TrainConfig, networkx-free GraphAdapter, and station/signal/timetable repositories; models and graph_adapter fixture/roundtrip suites (17 tests) pass; `npm run check` and `npm run build` pass.
- 04 services/train/railway: ported GraphService, PathFinder, SignallingService, Train, TrainRepository, and RailwaySystem; services/train/railway/maps fixture suites (21 tests) pass including all 10 valid maps roundtrip and legacy Krakow failure; `npm run check` and `npm run build` pass.
- 05 states/events/targets/controllers: ported AppState/SetupState/ConstructionState/TrainPlacementState/SimulationState, `SimEvent` + input layer, keyboard shortcut mappings, simulation/construction/train-placement targets and controllers, and CameraController; added fixture-backed states/targets/controllers suites (24 tests), including target resolution against `interaction.json`; normalized `-0` in `Direction.opposite` and fixed Python floor-mod precision in `Time`; full test suite (87 tests), `npm run check`, and `npm run build` pass.
- 06 renderer/draw utils: ported Canvas 2D `Renderer` (DPR canvas init, primitives, text, cached/smooth images, clip, alpha overlay), `IconLoader` (/icons URL normalization, white alpha tint, path cache), and `grid`/`tracks`/`nodes`/`lines`/`signal`/`station`/`train` draw helpers plus `lib/color.ts`; added mock-context `tests/draw_utils.test.ts` (27 tests) covering all edge actions, platform offsets, dotted/tunnel geometry, grid, station, signal, train lighten/locomotive/wrap cases and icon loading; `npm test -- tests/draw_utils.test.ts`, `npm run check`, and `npm run build` pass.
- 07 app shell/home/setup UI: added Svelte home screen (map manifest cards, create/open, load-error notice), fixed-step 20 FPS accumulator, canvas pointer/wheel/keyboard input plumbing, JSON manifest/open/save (blob/File System Access) and DOM alert/input/confirm modals, app controller/phase strategy (setup `trains.load_state()`, simulation transition start-time/reset/save-state/lock handling, Phase 08 placeholder), construction and train-placement common/tool views, and DOM overlays for top/mode/tool buttons, panels and zoom; added `tests/app_io.test.ts` (11 tests) for open/save, manifest fetch/load, setup IO/confirm flows and fixed-step accumulator. Acceptance `npm test -- tests/app_io.test.ts && npm test && npm run check && npm run build` passes (125 tests total, 0 check errors, build succeeds).
- 08 simulation/timetable UI: ported `SimulationView` (grid/edges/actions/locks/platform preview, junctions, blocked nodes, signal selected/hover/next/auto + shift colors, stations, train colors/highlight, target/preview dotted line), `SimulationMode` start-time prompt/re-prompt/cancel flow and exact pause/tick loop, `TimeControlButtons` layout/shortcuts, `TrainPanel`/`TrainPanelManager` (4-panel eviction, schedule selector, startup/reverse/shutdown/remove schedule), and pure TS `TimetableEditor`/`TimetableManager` with validation, get_data/set_data, computed times, expandable rows, and repository add/edit/delete; added Svelte simulation overlay components (time controls, time display, end button + action confirm, train panels, schedule selector modal) and timetable window/editor modal with setup wiring; also wired `RailwaySystem.routes` to the timetable repository so schedule changes/removals work. Added `tests/timetable_ui.test.ts` and `tests/simulation_logic.test.ts` (13 tests). Acceptance `cd web && npm test -- tests/timetable_ui.test.ts tests/simulation_logic.test.ts && npm test && npm run check && npm run build` passes (138 tests total, 0 check errors, build succeeds).
- 09 verification/deploy: added `web/README.md` (install/dev/test/build, static hosting, sync-assets manifest, Krakow legacy note, Python cross-check, manual smoke checklist); added `web/tests/parity.test.ts` (5 tests: fixture set/documentation, all populated fixture sections, `TimeControlMode` values from `config.json`, Krakow expected failure, no forbidden source references); cleaned remaining comment mentions of forbidden stack names and removed unused simulation placeholder CSS; verified `npm test` (143 tests), `npm run check` (0 errors), `npm run build`, static `dist` serving with root-relative manifest/map/icon URLs and no eager map bundling, and Python-reference reload parity of web-saved maps for all 10 loadable maps. Interactive browser smoke remains a documented manual QA item.
