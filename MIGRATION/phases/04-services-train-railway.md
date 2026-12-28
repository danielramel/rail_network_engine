# Phase 04 — Graph service, pathfinding, signalling, train, RailwaySystem

## Goal
Complete the pure domain layer and verify it against all map/operation fixtures.

## Read only
- `AGENTS.md`, `MIGRATION/README.md`, `MIGRATION/STATUS.md`
- `src/core/models/railway/{graph_service,path_finder,signalling_service,railway_system}.py`
- `src/core/models/train.py`, `src/core/models/repositories/train_repository.py`
- `MIGRATION/fixtures/operations.json` and `MIGRATION/fixtures/maps.json` (do not print whole fixtures)
- `MIGRATION/fixtures/README.md` (normalization/tolerance rules)

## Write
- `web/src/core/models/train.ts`
- `web/src/core/models/repositories/train_repository.ts`
- `web/src/core/models/railway/{graph_service,path_finder,signalling_service,railway_system}.ts`
- `web/tests/{services,train,railway,maps}.test.ts`
- `MIGRATION/STATUS.md` update

## Constraints
- Port algorithms faithfully: A* (`find_grid_path`, tunnel path with turn penalty and reuse
  penalty), GraphService section/platform/train previews, SignallingService connect/auto-connect/
  drop/passed/reached/set_initial_path/locks, Train speed profile/movement using `DT = 1/Config.FPS`.
- Beware Python class-level attributes: implement per-instance state (`Train` fields defaults,
  `SignallingService.auto_signals`, repository `_saved_states`). Preserve the exact logic, including
  the `_path_distance`/occupied-rail computation and `TrainConfig.copy()` acceleration/deceleration.
- `RailwaySystem.replace_from_dict` must load deep-copied data, reset all repositories if any
  section fails, and mark saved; `to_dict` shape unchanged.
- Save/load JSON must roundtrip with `normalize_saved` semantic ordering (see fixtures README).
  Use fixtures maps summary fields and `saved_sha256` (canonical deep compare) — all 10 valid maps
  must load and summarize; `Krakow.json` is expected `load_ok: false` with the same error class/message.
- Do not import pygame/PyQt/networkx; no rendering code yet.

## Acceptance
```bash
cd web && npm test -- tests/services.test.ts tests/train.test.ts tests/railway.test.ts tests/maps.test.ts && npm run check && npm run build
```
All `operations.json` behaviors match (float tolerance 1e-9), train tick snapshots match,
synthetic save document matches, and map summaries/roundtrips match. Update `STATUS.md`,
stage only phase files, commit.
