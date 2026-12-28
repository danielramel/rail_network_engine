# Phase 03 — Models, graph adapter, repositories

## Goal
Port non-service domain models, the networkx-free `GraphAdapter`, and repositories (stations/signals/timetables) while preserving the saved JSON shape.

## Read only
- `AGENTS.md`, `MIGRATION/README.md`, `MIGRATION/STATUS.md`
- `src/core/models/{time,station,signal,schedule,timetable,train_config,rail}.py`
- `src/core/models/railway/graph_adapter.py`
- `src/core/models/repositories/{station_repository,signal_repository,timetable_repository}.py`
- `MIGRATION/fixtures/operations.json` (`timetable`, `time` sections) and `geometry.json` if needed
- raw structure of one map (`maps/30a.json` is small) only for graph node/edge field names

## Write
- `web/src/core/models/{time,station,signal,schedule,timetable,train_config}.ts`
- `web/src/core/models/repositories/{station_repository,signal_repository,timetable_repository}.ts`
- `web/src/core/models/railway/graph_adapter.ts`
- `web/tests/{models,graph_adapter}.test.ts`
- `MIGRATION/STATUS.md` update

## Constraints
- Replace `networkx.Graph` with an undirected adjacency map keyed by canonical node keys and
  canonical edge keys; preserve insertion order where cheap and exact node-link save shape:
  `{directed:false, multigraph:false, graph:{}, nodes:[{id:{x,y,level}, ...attrs}], edges:[{source:{...},target:{...}, speed, length, level, station?}]}`.
- `GraphAdapter.from_dict` mutates input in Python; in TS return/copy safely. Strip transient
  `signal`/`blocked` node attrs and `locked` edge attrs in `to_dict` like Python.
- Node lazily holds a `Signal` object under `signal` attr; repository methods match Python
  (`has`, `has_with_pose`, `set`, `remove`, `all`, `reset_all`, `to_dict`, `from_dict`), signals
  serialized as Pose dicts (`{node, direction}`) in the `signal_repository` list.
- Station platforms are sets of edge sets; normalize comparisons via canonical edge keys; keep
  station/signal/timetable `to_dict`/`from_dict` exact (`next_id`, etc.).
- Timetable `stops` order is semantic. Time/rounding use Python semantics (`//` floor).
- Do not implement `Train`/`TrainRepository`/services yet (Phase 04) except tiny type stubs if
  strictly needed; keep `npm run check` green.

## Acceptance
```bash
cd web && npm test -- tests/models.test.ts tests/graph_adapter.test.ts && npm run check && npm run build
```
Verify Time HMS/in_minutes/add wrapping, timetable to_dict/create_schedule/get_full_travel_time,
Station/Signal serialization, GraphAdapter add/remove/attrs/neighbors/degree/edge data, and a
node-link roundtrip against a raw graph. Update `STATUS.md`, stage only phase files, commit.
